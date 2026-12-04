import { describe, it, expect, vi, afterEach } from "vitest";

/**
 * Finish has to see the words the engine is still finalising. Recognition
 * delivers a phrase's final result 1–3 s after it is spoken, so a Finish
 * tapped right after the last word used to be judged "too short" and needed a
 * second tap.
 */
class FakeRecognition {
  static last: FakeRecognition | null = null;
  lang = "";
  continuous = false;
  interimResults = false;
  onresult: ((e: unknown) => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  /** Words the engine is "still processing"; delivered as final on stop(). */
  pending = "";
  /** Simulates an engine that never answers stop() (timeout path). */
  silent = false;
  constructor() {
    FakeRecognition.last = this;
  }
  start() {}
  abort() {}
  stop() {
    if (this.silent) return;
    setTimeout(() => {
      if (this.pending) {
        this.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: this.pending } }] });
      }
      this.onend?.();
    }, 300);
  }
}

async function freshSession() {
  vi.resetModules();
  vi.stubGlobal("window", {
    SpeechRecognition: FakeRecognition,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
  });
  vi.stubGlobal("navigator", {}); // no mediaDevices: the level meter is skipped
  const { SpeechSession } = await import("@/lib/speech");
  const session = new SpeechSession("en", { onTranscript: () => {}, onLevel: () => {}, onError: () => {} });
  await session.start();
  return session;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SpeechSession.finalize", () => {
  it("waits for the words the engine is still finalising", async () => {
    const sentence = "practice beats talent every single time and small habits compound daily";
    // stop() alone (what Finish used to call) loses them…
    const before = await freshSession();
    FakeRecognition.last!.pending = sentence;
    expect(before.stop().segments).toEqual([]);
    // …finalize() keeps them.
    const session = await freshSession();
    FakeRecognition.last!.pending = sentence;
    const result = await session.finalize();
    expect(result.segments.map((s) => s.text).join(" ")).toBe(sentence);
  });

  it("gives up after the grace period if the engine never answers", async () => {
    const session = await freshSession();
    FakeRecognition.last!.silent = true;
    const started = Date.now();
    const result = await session.finalize(200);
    expect(Date.now() - started).toBeLessThan(1000);
    expect(result.segments).toEqual([]);
  });
});

describe("SpeechSession under interruption", () => {
  const interimResult = (text: string) => ({
    resultIndex: 0,
    results: [{ isFinal: false, 0: { transcript: text } }],
  });

  it("keeps the phrase that was still interim when recognition ends", async () => {
    // A call, an alarm or a screen lock ends recognition without finalising
    // the last phrase; the restarted engine's first result used to overwrite it.
    const session = await freshSession();
    const rec = FakeRecognition.last!;
    rec.onresult!(interimResult("the words right before the call"));
    rec.onend!();
    rec.onresult!(interimResult("after the call"));
    const result = session.stop();
    expect(result.segments.map((s) => s.text)).toEqual(["the words right before the call", "after the call"]);
  });

  it("does not duplicate a phrase that was already final", async () => {
    const session = await freshSession();
    const rec = FakeRecognition.last!;
    rec.onresult!({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: "already final" } }] });
    rec.onend!();
    expect(session.stop().segments.map((s) => s.text)).toEqual(["already final"]);
  });

  it("snapshot() includes interim words without stopping the take", async () => {
    const session = await freshSession();
    const rec = FakeRecognition.last!;
    rec.onresult!({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: "first" } }] });
    rec.onresult!(interimResult("second"));
    const snap = session.snapshot();
    expect(snap.segments.map((s) => s.text)).toEqual(["first", "second"]);
    // Still recording: more words keep arriving and stop() still sees them.
    rec.onresult!({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: "second third" } }] });
    expect(session.stop().segments.map((s) => s.text)).toEqual(["first", "second third"]);
  });

  it("reports an interruption when the system mutes the microphone", async () => {
    vi.resetModules();
    const trackListeners: Record<string, () => void> = {};
    const track = {
      addEventListener: (ev: string, fn: () => void) => (trackListeners[ev] = fn),
      stop: () => {},
    };
    class FakeAudioContext {
      state = "running";
      listeners: Record<string, () => void> = {};
      addEventListener(ev: string, fn: () => void) {
        this.listeners[ev] = fn;
      }
      createMediaStreamSource() {
        return { connect: () => {} };
      }
      createAnalyser() {
        return { fftSize: 0, frequencyBinCount: 4, getByteTimeDomainData: () => {} };
      }
      resume() {
        return Promise.resolve();
      }
      close() {
        return Promise.resolve();
      }
    }
    vi.stubGlobal("window", { SpeechRecognition: FakeRecognition, setTimeout, clearTimeout, setInterval, clearInterval });
    vi.stubGlobal("AudioContext", FakeAudioContext);
    vi.stubGlobal("requestAnimationFrame", () => 0);
    vi.stubGlobal("cancelAnimationFrame", () => {});
    vi.stubGlobal("navigator", {
      mediaDevices: {
        getUserMedia: async () => ({ getAudioTracks: () => [track], getTracks: () => [track] }),
      },
    });
    const { SpeechSession } = await import("@/lib/speech");
    const onInterrupted = vi.fn();
    const session = new SpeechSession("en", { onTranscript: () => {}, onLevel: () => {}, onError: () => {}, onInterrupted });
    await session.start();
    await vi.waitFor(() => expect(trackListeners.mute).toBeTypeOf("function"));
    trackListeners.mute();
    expect(onInterrupted).toHaveBeenCalledTimes(1);
    // Not after the take is stopped.
    session.stop();
    trackListeners.ended();
    expect(onInterrupted).toHaveBeenCalledTimes(1);
  });
});

describe("SpeechSession leg duration across device sleep", () => {
  it("uses the wall clock when the monotonic clock stood still while the phone slept", async () => {
    const session = await freshSession();
    // 60 s of wall time pass, but performance.now() barely moves: a lock.
    const realNow = Date.now;
    const t0 = realNow();
    vi.spyOn(Date, "now").mockImplementation(() => t0 + 60_000);
    const result = session.stop();
    vi.restoreAllMocks();
    expect(result.durationSec).toBeGreaterThanOrEqual(59);
  });

  it("keeps the monotonic clock when no sleep happened", async () => {
    const session = await freshSession();
    // A small wall-clock adjustment (NTP) must not change the duration.
    const t0 = Date.now();
    vi.spyOn(Date, "now").mockImplementation(() => t0 + 2_000);
    const result = session.stop();
    vi.restoreAllMocks();
    expect(result.durationSec).toBeLessThan(1);
  });
});
