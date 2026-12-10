import type { AudioTrace } from "./types";
import { FRAME_SIZE, frameFeatures, newDetector, round1 } from "./vocal";

/**
 * Samples the microphone stream the recorder already has open, ~20 times a
 * second, and keeps one row per sample (level and pitch). No audio is kept.
 *
 * Cost: one 2048-sample read and one pitch estimate every 50 ms, a fraction of
 * a millisecond each, so about 1% of one core. It runs on the main thread on
 * purpose: an AudioWorklet needs its own script file, and the app's content
 * security policy only allows scripts from its own origin. The browser's
 * AnalyserNode already does the buffering off the main thread.
 */

/** Sampling interval. 20 Hz is plenty for pitch contour and pause timing. */
export const SAMPLE_INTERVAL_MS = 50;
/** Stop collecting past this, so a forgotten recording cannot grow without bound (~40 minutes). */
export const MAX_FRAMES = 48_000;

export class VocalSampler {
  private analyser: AnalyserNode;
  private buf = new Float32Array(FRAME_SIZE);
  private detector = newDetector();
  private trace: AudioTrace = { tMs: [], db: [], st: [] };
  private timer: number | null = null;

  /** `originMs` is the performance.now() reading that frame times are measured from. */
  constructor(
    private ctx: AudioContext,
    source: AudioNode,
    private originMs: number,
  ) {
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = FRAME_SIZE;
    // No smoothing: the analyser's own averaging would blur the level between frames.
    this.analyser.smoothingTimeConstant = 0;
    source.connect(this.analyser);
  }

  /** Whether the browser can read float samples at all (some older WebViews cannot). */
  static supported(ctx: AudioContext): boolean {
    return typeof ctx.createAnalyser === "function" && typeof AnalyserNode !== "undefined" && "getFloatTimeDomainData" in AnalyserNode.prototype;
  }

  start() {
    this.timer = window.setInterval(() => this.sample(), SAMPLE_INTERVAL_MS);
  }

  private sample() {
    if (this.trace.tMs.length >= MAX_FRAMES) return;
    this.analyser.getFloatTimeDomainData(this.buf);
    const f = frameFeatures(this.buf, this.ctx.sampleRate, this.detector);
    this.trace.tMs.push(Math.round(performance.now() - this.originMs));
    this.trace.db.push(round1(f.db));
    this.trace.st.push(f.st === null ? null : round1(f.st));
  }

  stop(): AudioTrace {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    return this.trace;
  }
}
