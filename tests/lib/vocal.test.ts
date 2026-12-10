import { describe, expect, it } from "vitest";
import {
  LONG_PAUSE_MS,
  PITCH_SD_BAND,
  analyzeVocal,
  atBoundaryShare,
  findPauses,
  mergeTraces,
  pauseQualityScore,
  pitchVariation,
  traceFromSignal,
  vocalVarietyScore,
  FLAT_SCORE,
  WILD_SCORE,
} from "@/lib/vocal";
import type { AudioTrace } from "@/lib/types";

const SR = 16_000;

/** A tone whose pitch follows `hz(t)` and whose level follows `amp(t)`; one entry per segment of `seconds`. */
function tone(seconds: number, hz: (t: number) => number, amp: (t: number) => number = () => 0.3): Float32Array {
  const out = new Float32Array(Math.round(seconds * SR));
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    phase += (2 * Math.PI * hz(t)) / SR;
    out[i] = amp(t) * Math.sin(phase);
  }
  return out;
}
const silence = (seconds: number) => new Float32Array(Math.round(seconds * SR));
const concat = (...parts: Float32Array[]) => {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};

const steady = (s: number) => tone(s, () => 200);
/** 150–260 Hz, swinging twice a second: roughly 3.4 semitones of spread. */
const gliding = (s: number) => tone(s, (t) => 205 + 55 * Math.sin(2 * Math.PI * 0.6 * t), (t) => 0.3 + 0.15 * Math.sin(2 * Math.PI * 0.4 * t));

describe("pitch variation", () => {
  it("a steady tone has no variation and scores as a monotone", () => {
    const trace = traceFromSignal(steady(20), SR);
    const p = pitchVariation(trace);
    expect(p.sdSt).toBeLessThan(0.3);
    const v = analyzeVocal(trace)!;
    expect(v.varietyScore).toBeLessThanOrEqual(FLAT_SCORE + 15);
  });

  it("a gliding tone varies and scores clearly higher", () => {
    const flat = analyzeVocal(traceFromSignal(steady(20), SR))!;
    const glide = analyzeVocal(traceFromSignal(gliding(20), SR))!;
    expect(glide.pitchSdSt).toBeGreaterThan(PITCH_SD_BAND[0] - 0.5);
    expect(glide.varietyScore).toBeGreaterThan(flat.varietyScore + 40);
  });

  it("is relative to the speaker's own pitch: the same melody an octave up scores the same", () => {
    const low = analyzeVocal(traceFromSignal(tone(20, (t) => 120 + 33 * Math.sin(2 * Math.PI * 0.6 * t)), SR))!;
    const high = analyzeVocal(traceFromSignal(tone(20, (t) => 240 + 66 * Math.sin(2 * Math.PI * 0.6 * t)), SR))!;
    expect(Math.abs(low.pitchSdSt - high.pitchSdSt)).toBeLessThan(0.4);
  });

  it("ignores frames the tracker is unsure about (noise is not pitch)", () => {
    let seed = 7;
    const noise = new Float32Array(20 * SR).map(() => {
      seed = (seed * 16807) % 2147483647;
      return ((seed / 2147483647) * 2 - 1) * 0.2;
    });
    const trace = traceFromSignal(noise, SR);
    expect(trace.st.filter((v) => v !== null).length).toBeLessThan(trace.st.length * 0.2);
  });
});

describe("variety scoring", () => {
  it("floors a monotone, tops out in the band, and never rises above the band for wild swings", () => {
    expect(vocalVarietyScore(0.2, 0.5)).toBeLessThanOrEqual(FLAT_SCORE);
    expect(vocalVarietyScore(3.5, 5)).toBe(100);
    const wild = vocalVarietyScore(12, 20);
    expect(wild).toBeLessThan(100);
    expect(wild).toBeGreaterThanOrEqual(WILD_SCORE);
  });

  it("is monotone below the band", () => {
    expect(vocalVarietyScore(1.5, 5)).toBeGreaterThan(vocalVarietyScore(0.8, 5));
    expect(vocalVarietyScore(2.4, 5)).toBeGreaterThan(vocalVarietyScore(1.5, 5));
  });
});

describe("pauses", () => {
  // speech 3 s, 1 s gap, 4 s, 2.5 s gap, 4 s, 0.2 s gap (too short), 3 s
  const talk = () => concat(steady(3), silence(1), gliding(4), silence(2.5), gliding(4), silence(0.2), gliding(3));

  it("counts gaps by length, ignoring too-short ones", () => {
    const { pauses } = findPauses(traceFromSignal(talk(), SR));
    expect(pauses).toHaveLength(2);
    // A frame is 128 ms at 16 kHz, so each edge is good to about one frame.
    expect(pauses[0].durationMs).toBeGreaterThan(800);
    expect(pauses[0].durationMs).toBeLessThan(1200);
    expect(pauses[1].durationMs).toBeGreaterThan(2300);
    expect(pauses[1].durationMs).toBeLessThan(2700);
  });

  it("does not count the lead-in or the tail as pauses", () => {
    const { pauses } = findPauses(traceFromSignal(concat(silence(3), gliding(15), silence(4)), SR));
    expect(pauses).toEqual([]);
  });

  it("reports count, median, and how many ran two seconds or more", () => {
    const v = analyzeVocal(traceFromSignal(talk(), SR))!;
    expect(v.pauses.count).toBe(2);
    expect(v.pauses.over2s).toBe(1);
    expect(LONG_PAUSE_MS).toBe(2000);
    expect(v.pauses.medianMs).toBeGreaterThan(1500);
    expect(v.pauses.medianMs).toBeLessThan(1900);
  });

  it("adds silence the mic could not hear (the user tapped Pause between legs)", () => {
    const v = analyzeVocal(traceFromSignal(talk(), SR), [], [{ atMs: 20_000, durationMs: 3000 }])!;
    expect(v.pauses.count).toBe(3);
    expect(v.pauses.over2s).toBe(2);
  });

  it("treats a stretch where the page was throttled as unknown, not silent", () => {
    const trace = traceFromSignal(concat(gliding(8), gliding(8)), SR);
    const cut: AudioTrace = { tMs: trace.tMs.map((t, i) => (i < trace.tMs.length / 2 ? t : t + 5000)), db: trace.db, st: trace.st };
    expect(findPauses(cut).pauses).toEqual([]);
  });

  it("is quiet-voice and loud-voice neutral: silence is relative to the speaker's own level", () => {
    const loud = traceFromSignal(concat(tone(5, () => 200, () => 0.5), silence(1), tone(8, () => 200, () => 0.5)), SR);
    const quiet = traceFromSignal(concat(tone(5, () => 200, () => 0.02), silence(1), tone(8, () => 200, () => 0.02)), SR);
    expect(findPauses(loud).pauses).toHaveLength(1);
    expect(findPauses(quiet).pauses).toHaveLength(1);
  });
});

describe("pause quality", () => {
  const good = { perMin: 8, medianMs: 800, longShare: 0, atBoundaryShare: 1 };

  it("rewards a steady rhythm of short, well-placed pauses", () => {
    expect(pauseQualityScore(good)).toBe(100);
  });

  it("penalises dead air", () => {
    expect(pauseQualityScore({ ...good, medianMs: 2500, longShare: 0.8 })).toBeLessThan(70);
  });

  it("penalises pauses in the middle of sentences", () => {
    expect(pauseQualityScore({ ...good, atBoundaryShare: 0 })).toBeLessThan(pauseQualityScore(good));
  });

  it("penalises a talk with no pauses at all, and a halting one", () => {
    expect(pauseQualityScore({ perMin: 0, medianMs: null, longShare: 0, atBoundaryShare: null })).toBeLessThan(90);
    expect(pauseQualityScore({ ...good, perMin: 30 })).toBeLessThan(pauseQualityScore(good));
  });

  it("leaves placement out when it cannot be read", () => {
    expect(pauseQualityScore({ ...good, atBoundaryShare: null })).toBe(100);
  });
});

describe("pause placement", () => {
  const pauses = [
    { atMs: 5000, durationMs: 800 },
    { atMs: 12_000, durationMs: 800 },
  ];
  const seg = (t: number) => ({ text: "x", t });

  it("counts a pause with a segment finalised just after it as a sentence end", () => {
    expect(atBoundaryShare(pauses, [seg(1000), seg(6500), seg(9000), seg(13_000)])).toBe(1);
    expect(atBoundaryShare(pauses, [seg(1000), seg(6500), seg(9000), seg(20_000)])).toBe(0.5);
  });

  it("is null when the recogniser gave too few segments to tell", () => {
    expect(atBoundaryShare(pauses, [seg(30_000)])).toBeNull();
  });
});

describe("too little audio", () => {
  it("gives no measurement for a few seconds of speech", () => {
    expect(analyzeVocal(traceFromSignal(gliding(6), SR))).toBeNull();
  });

  it("gives none for silence or an empty trace", () => {
    expect(analyzeVocal(traceFromSignal(silence(30), SR))).toBeNull();
    expect(analyzeVocal({ tMs: [], db: [], st: [] })).toBeNull();
  });

  it("gives none when there is speech-level sound but no voiced pitch", () => {
    let seed = 3;
    const noise = new Float32Array(20 * SR).map(() => {
      seed = (seed * 16807) % 2147483647;
      return ((seed / 2147483647) * 2 - 1) * 0.2;
    });
    expect(analyzeVocal(traceFromSignal(noise, SR))).toBeNull();
  });
});

describe("mergeTraces", () => {
  it("puts each leg on the shared timeline", () => {
    const a = traceFromSignal(gliding(2), SR);
    const merged = mergeTraces([
      { trace: a, offsetMs: 0 },
      { trace: a, offsetMs: 10_000 },
    ]);
    expect(merged.tMs).toHaveLength(a.tMs.length * 2);
    expect(merged.tMs[a.tMs.length]).toBe(10_000);
  });
});
