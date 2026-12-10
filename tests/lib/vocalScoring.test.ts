import { beforeEach, describe, expect, it } from "vitest";
import { computeMetrics, PACE_WPM_WEIGHT, paceScore } from "@/lib/metrics";
import { computeEight, overallFromEight, unscorableMetrics } from "@/lib/progression";
import { mergeLegs } from "@/lib/legs";
import { saveDraft, loadDraft, clearDraft } from "@/lib/draft";
import { traceFromSignal } from "@/lib/vocal";
import { buildUserMessage, SYSTEM_PROMPT, validate } from "../../server/coach";
import { METRIC_KEYS, type AudioTrace, type Metrics, type VocalMetrics } from "@/lib/types";

const SR = 16_000;
function tone(seconds: number, hz: (t: number) => number): Float32Array {
  const out = new Float32Array(Math.round(seconds * SR));
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    phase += (2 * Math.PI * hz(i / SR)) / SR;
    out[i] = 0.3 * Math.sin(phase);
  }
  return out;
}
const lively = (): AudioTrace => traceFromSignal(tone(24, (t) => 205 + 55 * Math.sin(2 * Math.PI * 0.6 * t)), SR);
const monotone = (): AudioTrace => traceFromSignal(tone(24, () => 200), SR);

// 24 seconds at 120 words per minute inside the English band.
const words = Array.from({ length: 48 }, (_, i) => `word${i}`).join(" ");
const input = { segments: [{ text: words, t: 24_000 }], pauses: [], durationSec: 24, lang: "en" as const };

describe("Pace with a measured microphone trace", () => {
  it("is 60% words-per-minute and 40% pause quality", () => {
    const m = computeMetrics({ ...input, audio: lively() });
    expect(m.vocal).toBeDefined();
    expect(PACE_WPM_WEIGHT).toBe(0.6);
    expect(m.paceWpmScore).toBe(paceScore(m.wpm, "en"));
    expect(m.paceScore).toBe(Math.round(0.6 * m.paceWpmScore! + 0.4 * m.vocal!.pauseScore));
  });

  it("scores a monotone low on vocal variety and a lively voice high, end to end", () => {
    const flat = computeMetrics({ ...input, audio: monotone() });
    const alive = computeMetrics({ ...input, audio: lively() });
    expect(computeEight(flat, null).vocalVariety!).toBeLessThan(30);
    expect(computeEight(alive, null).vocalVariety!).toBeGreaterThan(computeEight(flat, null).vocalVariety! + 40);
  });

  it("is the words-per-minute band alone without audio", () => {
    const m = computeMetrics(input);
    expect(m.vocal).toBeUndefined();
    expect(m.paceScore).toBe(paceScore(m.wpm, "en"));
    expect(m.paceWpmScore).toBeUndefined();
  });

  it("measures nothing for a typed answer, even if a trace exists", () => {
    const m = computeMetrics({ ...input, typed: true, audio: lively() });
    expect(m.vocal).toBeUndefined();
  });

  it("measures nothing when there is too little speech", () => {
    const short = traceFromSignal(tone(4, (t) => 200 + 50 * Math.sin(t * 3)), SR);
    expect(computeMetrics({ ...input, audio: short }).vocal).toBeUndefined();
  });
});

const base = (over: Partial<Metrics> = {}): Metrics => ({
  durationSec: 24,
  wordCount: 48,
  wpm: 120,
  fillers: { total: 0, perMin: 0, counts: {} },
  repetitions: { count: 0, examples: [] },
  pauses: { count: 0, longestMs: 0 },
  vocab: { unique: 40, ttr: 0.8, avgWordLen: 5 },
  paceScore: 100,
  fillerScore: 100,
  fluencyScore: 100,
  ...over,
});
const vocal = (variety: number): VocalMetrics => ({
  pitchSdSt: 3,
  pitchRangeSt: 8,
  volumeSdDb: 5,
  voicedSec: 15,
  pauses: { count: 4, perMin: 8, medianMs: 800, over2s: 0, atBoundaryShare: null },
  varietyScore: variety,
  pauseScore: 90,
});

describe("vocal variety in the scores", () => {
  it("is scored from the audio even before the coach report arrives", () => {
    expect(computeEight(base({ vocal: vocal(64) }), null).vocalVariety).toBe(64);
  });

  it("is left out of a typed take, and of a take whose microphone could not be analysed", () => {
    expect(unscorableMetrics({ typed: true })).toEqual(["pace", "vocalVariety"]);
    expect(unscorableMetrics({})).toEqual(["vocalVariety"]);
    expect(unscorableMetrics({ vocal: vocal(70) })).toEqual([]);
    expect(computeEight(base({ typed: true, vocal: vocal(64) }), null).vocalVariety).toBeNull();
  });

  it("joins Delivery: a flat voice lowers the overall by its share of the Delivery weight", () => {
    const all = Object.fromEntries(METRIC_KEYS.map((k) => [k, 80])) as Record<(typeof METRIC_KEYS)[number], number>;
    expect(overallFromEight({ ...all })).toBe(80);
    // Delivery = (80 × 3 + 20) / 4 = 65 → 0.4 × 65 + 0.6 × 80 = 74
    expect(overallFromEight({ ...all, vocalVariety: 20 })).toBe(74);
  });

  it("is averaged only when present: no voice, no change to the other metrics' weights", () => {
    const all = Object.fromEntries(METRIC_KEYS.map((k) => [k, 80])) as Record<(typeof METRIC_KEYS)[number], number | null>;
    expect(overallFromEight({ ...all, vocalVariety: null, pace: 40 }, ["vocalVariety"])).toBe(
      Math.round(0.4 * ((40 + 80 + 80) / 3) + 0.6 * 80),
    );
  });
});

describe("merging legs", () => {
  const trace: AudioTrace = { tMs: [0, 50, 100], db: [-20, -20, -20], st: [1, 2, 3] };
  const leg = (audio?: AudioTrace, pausedAfterMs = 0) => ({
    segments: [],
    pauses: [],
    durationSec: 10,
    pausedAfterMs,
    audio,
  });

  it("puts each leg's audio on the merged timeline and reports the pauses the mic missed", () => {
    const merged = mergeLegs([leg(trace, 4000), leg(trace)]);
    expect(merged.audio!.tMs).toEqual([0, 50, 100, 14_000, 14_050, 14_100]);
    expect(merged.pausedGaps).toEqual([{ atMs: 10_000, durationMs: 4000 }]);
  });

  it("has no audio when no leg had any", () => {
    expect(mergeLegs([leg()]).audio).toBeUndefined();
  });
});

describe("drafts", () => {
  beforeEach(() => {
    clearDraft();
  });

  it("never write the microphone trace to storage", () => {
    saveDraft({
      kind: "scenario",
      refId: "x",
      lang: "en",
      promptTitle: "t",
      promptText: "p",
      usedTyping: false,
      legs: [{ segments: [{ text: "one two three", t: 1 }], pauses: [], durationSec: 5, pausedAfterMs: 0, audio: { tMs: [1], db: [-3], st: [null] } }],
    });
    expect(localStorage.getItem("fakundiae.takeDraft.v1")!).not.toMatch(/"audio"/);
    expect(loadDraft()?.legs[0].audio).toBeUndefined();
  });
});

describe("what the coach is told about the voice", () => {
  const req = () => ({
    lang: "en" as const,
    transcript: "this is a perfectly ordinary spoken transcript with enough words in it",
    promptTitle: "t",
    promptText: "p",
    durationSec: 30,
    metrics: { wpm: 130, wordCount: 65, vocal: vocal(64) },
  });

  it("accepts the vocal numbers in the payload and passes them on as ground truth", () => {
    const r = validate(req());
    expect(r).not.toBeNull();
    expect(buildUserMessage(r!)).toContain('"pitchSdSt": 3');
  });

  it("is told not to re-score them, in both languages", () => {
    expect(SYSTEM_PROMPT.en).toMatch(/NOT re-score or second-guess/);
    expect(SYSTEM_PROMPT.de).toMatch(/NICHT neu bewerten/);
  });

  it("is told what flat means, so 'your pitch stayed flat' rests on the numbers", () => {
    expect(SYSTEM_PROMPT.en).toMatch(/pitchSdSt under about 1\.5/);
    expect(SYSTEM_PROMPT.de).toMatch(/pitchSdSt unter etwa 1,5/);
  });
});
