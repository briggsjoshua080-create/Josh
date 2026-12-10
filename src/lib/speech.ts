import type { AudioTrace, Lang, PauseEvent, SpeechSegment } from "./types";
import { VocalSampler } from "./vocalSampler";

/**
 * Web Speech API wrapper: continuous recognition with auto-restart (Chrome
 * ends recognition after silence), pause detection from result timing, and a
 * parallel AnalyserNode so the UI can breathe with the actual voice level.
 *
 * E2E hook: `window.__fakundiaeInjectSpeech(text)` feeds synthetic segments so the
 * full loop is testable in headless browsers with no speech service.
 */

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
}

const RECOGNITION_LANG: Record<Lang, string> = { en: "en-US", de: "de-DE" };
/** Silence at or beyond this counts as a pause — on-mic or paused alike. */
export const PAUSE_THRESHOLD_MS = 1500;

export function speechSupported(): boolean {
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export interface RecorderCallbacks {
  onTranscript: (finalText: string, interim: string) => void;
  onLevel: (level: number) => void;
  onError: (code: "not-allowed" | "no-speech" | "unsupported" | "unknown") => void;
  /**
   * The system took the microphone away: a call, Siri, an alarm, a headset
   * that disconnected, or a screen lock. The screen should pause the take.
   */
  onInterrupted?: () => void;
}

export interface RecorderResult {
  segments: SpeechSegment[];
  pauses: PauseEvent[];
  durationSec: number;
  /**
   * When the speaker was actually heard, in ms since this recording started:
   * the first recognised word to the last (never later than the Finish tap).
   * Null if nothing was heard. Pace is measured over this window, so thinking
   * time before the first word is not counted as slow speech.
   */
  speech: { startMs: number; endMs: number } | null;
  /**
   * Level and pitch of the microphone signal, one row per ~50 ms, for the
   * on-device vocal measurements. Absent when the browser could not analyse the
   * microphone, and from snapshot() (a draft never carries it).
   */
  audio?: AudioTrace;
}

/**
 * How many consecutive non-benign recognition errors to absorb before giving
 * up. An error that recurs on every restart (a dropped headset, a blocked
 * speech service) otherwise turns the auto-restart into a tight loop.
 */
const MAX_FAILED_RESTARTS = 3;

/** Wall time running this far ahead of the monotonic clock means the device slept. */
const SLEEP_GAP_SEC = 5;

export class SpeechSession {
  private recognition: SpeechRecognitionLike | null = null;
  private segments: SpeechSegment[] = [];
  private pauses: PauseEvent[] = [];
  private interim = "";
  private startedAt = 0;
  /** Wall-clock twin of startedAt; see legDurationSec(). */
  private wallStartedAt = 0;
  private lastActivityAt = 0;
  private pauseOpenSince: number | null = null;
  private firstSpeechAt: number | null = null;
  private lastSpeechAt: number | null = null;
  private running = false;
  private tickTimer: number | null = null;
  private audioCtx: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private levelRaf: number | null = null;
  private vocal: VocalSampler | null = null;
  private failedRestarts = 0;

  constructor(
    private lang: Lang,
    private cb: RecorderCallbacks,
  ) {}

  async start(): Promise<void> {
    this.startedAt = performance.now();
    this.wallStartedAt = Date.now();
    this.lastActivityAt = this.startedAt;
    this.running = true;

    // Expose the E2E injection hook regardless of engine support.
    (window as unknown as Record<string, unknown>).__fakundiaeInjectSpeech = (text: string) => {
      this.pushFinal(text);
    };

    this.startLevelMeter();

    const w = window as unknown as Record<string, SpeechRecognitionCtor | undefined>;
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      this.cb.onError("unsupported");
    } else {
      this.attachRecognition(Ctor);
    }

    // Pause bookkeeping runs on a coarse tick, independent of the engine.
    this.tickTimer = window.setInterval(() => this.checkPause(), 250);
  }

  private attachRecognition(Ctor: SpeechRecognitionCtor) {
    const rec = new Ctor();
    rec.lang = RECOGNITION_LANG[this.lang];
    rec.continuous = true;
    rec.interimResults = true;

    rec.onresult = (e) => {
      this.markActivity();
      // Recognition is working again, so don't hold earlier failures against it.
      this.failedRestarts = 0;
      let interim = "";
      let heard = false;
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r[0].transcript.trim()) heard = true;
        if (r.isFinal) {
          const text = r[0].transcript.trim();
          if (text) this.segments.push({ text, t: Math.round(performance.now() - this.startedAt) });
        } else {
          interim += r[0].transcript;
        }
      }
      if (heard) this.noteSpeech();
      this.interim = interim;
      this.emit();
    };

    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        this.running = false;
        this.cb.onError("not-allowed");
      } else if (e.error === "no-speech" || e.error === "aborted") {
        // benign — auto-restart handles it
        this.failedRestarts = 0;
      } else {
        // audio-capture (headset dropped), network, language-not-supported…
        // These used to be silently swallowed: the UI kept pulsing, the timer
        // kept climbing, and nothing was being recorded.
        this.failedRestarts++;
        if (this.failedRestarts >= MAX_FAILED_RESTARTS) {
          // Stop trying: without this the onend/start cycle spins at ~4
          // restarts a second for the rest of the session, burning battery.
          this.running = false;
        }
        this.cb.onError("unknown");
      }
    };

    rec.onend = () => {
      // Keep the phrase that was still interim. When recognition ends without
      // finalising it (a call or alarm took the mic, the screen locked), the
      // restarted engine's first result overwrote `interim` and those words
      // were gone. No result can arrive from this instance after onend, so
      // this can never duplicate a final.
      const pending = this.interim.trim();
      if (pending) {
        this.segments.push({ text: pending, t: Math.round(performance.now() - this.startedAt) });
        this.interim = "";
        this.emit();
      }
      // Chrome stops after ~8s of silence and iOS Safari ends each utterance
      // outright (it ignores `continuous`); keep the session alive until the
      // user explicitly stops. A short delay avoids the InvalidStateError iOS
      // throws when start() is called in the same tick as onend.
      if (!this.running) return;
      window.setTimeout(() => {
        if (!this.running) return;
        try {
          rec.start();
        } catch {
          /* already started */
        }
      }, 250);
    };

    try {
      rec.start();
      this.recognition = rec;
    } catch {
      this.cb.onError("unknown");
    }
  }

  /** Record that words were just heard (interim or final): the edges of the speaking window. */
  private noteSpeech() {
    const now = performance.now();
    if (this.firstSpeechAt === null) this.firstSpeechAt = now;
    this.lastSpeechAt = now;
  }

  private pushFinal(text: string) {
    this.markActivity();
    if (text.trim()) this.noteSpeech();
    this.segments.push({ text: text.trim(), t: Math.round(performance.now() - this.startedAt) });
    this.interim = "";
    this.emit();
  }

  private emit() {
    this.cb.onTranscript(this.segments.map((s) => s.text).join(" "), this.interim);
  }

  private markActivity() {
    const now = performance.now();
    if (this.pauseOpenSince !== null) {
      const dur = now - this.pauseOpenSince;
      if (dur >= PAUSE_THRESHOLD_MS) {
        this.pauses.push({
          atMs: Math.round(this.pauseOpenSince - this.startedAt),
          durationMs: Math.round(dur),
        });
      }
      this.pauseOpenSince = null;
    }
    this.lastActivityAt = now;
  }

  private checkPause() {
    if (!this.running) return;
    const now = performance.now();
    if (this.pauseOpenSince === null && now - this.lastActivityAt >= PAUSE_THRESHOLD_MS) {
      this.pauseOpenSince = this.lastActivityAt;
    }
  }

  private async startLevelMeter() {
    try {
      // Acquiring the mic takes hundreds of ms even when already granted, and
      // seconds on a first prompt. stop() may well have run by the time it
      // resolves — and its cleanup already saw null fields, so without these
      // checks the stream and context are assigned afterwards and never torn
      // down: the browser's recording indicator stays lit with no UI to clear
      // it, and enough leaked AudioContexts hit Chrome's per-page limit.
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!this.running) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.mediaStream = stream;

      // A call or Siri mutes the track; a headset that disconnects (or a
      // revoked permission) ends it. Nothing listened before, so the screen
      // kept saying "Recording" while nothing was captured.
      const interrupted = () => {
        if (this.running) this.cb.onInterrupted?.();
      };
      const track = stream.getAudioTracks?.()[0];
      track?.addEventListener?.("mute", interrupted);
      track?.addEventListener?.("ended", interrupted);

      const ctx = new AudioContext();
      // iOS/Safari starts the context suspended until a user gesture resumes it.
      if (ctx.state === "suspended") await ctx.resume().catch(() => {});
      if (!this.running) {
        stream.getTracks().forEach((t) => t.stop());
        void ctx.close().catch(() => {});
        this.mediaStream = null;
        return;
      }
      this.audioCtx = ctx;
      // Safari reports "interrupted" while a call or alarm holds the audio
      // session. ("suspended" is deliberately not treated as one: iOS also
      // uses it for an idle context, which would pause a healthy take.)
      ctx.addEventListener?.("statechange", () => {
        if ((ctx.state as string) === "interrupted") interrupted();
      });

      const source = this.audioCtx.createMediaStreamSource(this.mediaStream);
      const analyser = this.audioCtx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      // Vocal measurements are an enhancement too: if the browser cannot read
      // float samples, the take is simply scored without them.
      try {
        if (VocalSampler.supported(ctx)) {
          this.vocal = new VocalSampler(ctx, source, this.startedAt);
          this.vocal.start();
        }
      } catch {
        this.vocal = null;
      }
      const data = new Uint8Array(analyser.frequencyBinCount);
      const loop = () => {
        if (!this.running) return;
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / data.length);
        // Drives the recording glow only. Loudness is deliberately not scored:
        // browsers apply automatic gain control, so the level mostly reflects
        // distance from the microphone, not how well the speaker projects.
        const level = Math.min(1, rms * 4);
        this.cb.onLevel(level);
        this.levelRaf = requestAnimationFrame(loop);
      };
      loop();
    } catch {
      // Level meter is progressive enhancement; recognition may still work.
    }
  }

  /**
   * Stop like stop(), but first let the engine deliver what it is still
   * holding. Recognition finalises a phrase 1–3 s after it is spoken (iOS
   * Safari only at the end of an utterance), so a Finish tapped right after
   * the last word used to count too few words: the take was judged "too
   * short", recording silently resumed, and the button seemed to need a
   * second tap. stop() asks the engine to flush; we wait for that (or
   * `graceMs`, whichever comes first), then tear down as usual. The recording
   * is timed at the moment Finish was pressed, not after the wait.
   */
  async finalize(graceMs = 1200): Promise<RecorderResult> {
    const endedAt = performance.now();
    const wallEndedAt = Date.now();
    const rec = this.recognition;
    if (rec && this.running) {
      this.running = false; // no auto-restart from onend
      await new Promise<void>((resolve) => {
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          resolve();
        };
        const timer = window.setTimeout(done, graceMs);
        rec.onend = done;
        rec.onerror = done;
        try {
          rec.stop();
        } catch {
          done();
        }
      });
    }
    return this.stop(endedAt, wallEndedAt);
  }

  /**
   * How long this leg ran. performance.now() is the right clock (immune to the
   * wall clock being adjusted), except that on Apple devices it can stand still
   * while the phone sleeps: a leg that spanned a lock came out shorter than
   * the timer the user watched, skewing pace. When the wall clock says
   * markedly more time passed, the device slept, and the wall clock is right.
   */
  private legDurationSec(endedAt: number, wallEndedAt: number): number {
    const mono = (endedAt - this.startedAt) / 1000;
    const wall = (wallEndedAt - this.wallStartedAt) / 1000;
    return wall - mono > SLEEP_GAP_SEC ? wall : mono;
  }

  /**
   * The live leg as it stands, without stopping anything: what a draft save
   * needs while the take is still being recorded. Interim words are included,
   * as stop() would include them.
   */
  snapshot(): RecorderResult {
    const now = performance.now();
    const pending = this.interim.trim();
    const segments = pending
      ? [...this.segments, { text: pending, t: Math.round(now - this.startedAt) }]
      : [...this.segments];
    const speech =
      this.firstSpeechAt !== null && this.lastSpeechAt !== null
        ? {
            startMs: Math.round(this.firstSpeechAt - this.startedAt),
            endMs: Math.round(this.lastSpeechAt - this.startedAt),
          }
        : null;
    return { segments, pauses: [...this.pauses], durationSec: this.legDurationSec(now, Date.now()), speech };
  }

  stop(endedAt = performance.now(), wallEndedAt = Date.now()): RecorderResult {
    this.running = false;

    // Keep the sentence still in flight. Recognition finalizes a phrase 1–3s
    // after it is spoken, so the last thing the user said is usually still
    // interim when they tap Finish — and they have already watched it render.
    // Without this it is dropped from the transcript, the word count, and
    // everything derived from them, at every stop (including every pause).
    const pending = this.interim.trim();
    if (pending) {
      this.segments.push({ text: pending, t: Math.round(performance.now() - this.startedAt) });
      this.interim = "";
    }

    // Close any open pause at stop time.
    if (this.pauseOpenSince !== null) {
      const dur = performance.now() - this.pauseOpenSince;
      if (dur >= PAUSE_THRESHOLD_MS) {
        this.pauses.push({
          atMs: Math.round(this.pauseOpenSince - this.startedAt),
          durationMs: Math.round(dur),
        });
      }
    }
    if (this.tickTimer !== null) clearInterval(this.tickTimer);
    if (this.levelRaf !== null) cancelAnimationFrame(this.levelRaf);
    try {
      // abort() only — stop() would try to flush a final result we cannot
      // wait for (this method returns synchronously), and calling both
      // discarded that result anyway. The pending text is captured above.
      this.recognition?.abort();
    } catch {
      /* noop */
    }
    const audio = this.vocal?.stop();
    this.vocal = null;
    this.mediaStream?.getTracks().forEach((t) => t.stop());
    this.audioCtx?.close().catch(() => {});
    delete (window as unknown as Record<string, unknown>).__fakundiaeInjectSpeech;

    const speech =
      this.firstSpeechAt !== null && this.lastSpeechAt !== null
        ? {
            startMs: Math.round(this.firstSpeechAt - this.startedAt),
            // A late final result lands after Finish was tapped; the take ended at the tap.
            endMs: Math.round(Math.min(this.lastSpeechAt, endedAt) - this.startedAt),
          }
        : null;

    return {
      segments: this.segments,
      pauses: this.pauses,
      durationSec: this.legDurationSec(endedAt, wallEndedAt),
      speech,
      ...(audio && audio.tMs.length > 0 ? { audio } : {}),
    };
  }
}
