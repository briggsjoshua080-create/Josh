import { describe, it, expect, vi, afterEach } from "vitest";
import { computeMetrics } from "@/lib/metrics";
import { mergeLegs } from "@/lib/legs";
import { deliveryCoaching, requestReport } from "@/lib/feedback";
import { blendScores, type Metrics } from "@/lib/types";

/**
 * Loudness was measured from the mic level, stored, and sent to Claude — but
 * it was never shown and its rubric never mentioned. Browsers also apply
 * automatic gain control, so it mostly measured distance from the microphone.
 * It is gone; old stored sessions that still carry the fields must keep working.
 */

const metrics = (over: Partial<Metrics> = {}): Metrics => ({
  durationSec: 60,
  wordCount: 120,
  wpm: 120,
  fillers: { total: 1, perMin: 1, counts: {} },
  repetitions: { count: 0, examples: [] },
  pauses: { count: 0, longestMs: 0 },
  vocab: { unique: 80, ttr: 0.67, avgWordLen: 4.5 },
  paceScore: 80,
  fillerScore: 90,
  fluencyScore: 70,
  ...over,
});

describe("loudness is no longer measured or scored", () => {
  it("computeMetrics produces no volume field", () => {
    const m = computeMetrics({ segments: [{ text: "a few words that were said out loud here", t: 0 }], pauses: [], durationSec: 30, lang: "en" });
    expect("volume" in m).toBe(false);
  });

  it("mergeLegs produces no volume field", () => {
    const merged = mergeLegs([{ segments: [], pauses: [], durationSec: 5, pausedAfterMs: 0 }]);
    expect("volume" in merged).toBe(false);
  });

  it("deliveryCoaching gives no volume coaching, even for an old session that stored a score", () => {
    const old = metrics({ volume: { mean: 0.05, std: 0.01, score: 30 } });
    expect("volume" in deliveryCoaching(old, "en")).toBe(false);
  });

  it("blendScores ignores a stored volume score and sets none", () => {
    const old = metrics({ volume: { mean: 0.3, std: 0.05, score: 10 } });
    const scores = blendScores(old, null);
    // (80 + 90 + 70) / 3 — the legacy volume score of 10 must not drag it down.
    expect(scores.overall).toBe(80);
    expect("volume" in scores).toBe(false);
  });
});

describe("what is sent to the coach", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("strips a stored volume (and durationSec) from the metrics of an older, still-unanalysed session", async () => {
    let sent: { metrics: Record<string, unknown> } | null = null;
    vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
      sent = JSON.parse(init.body);
      const judged = ["fluency", "confidence", "clarity", "message", "structure", "conciseness", "wordPower", "engagement", "audienceFocus"];
      const scores = Object.fromEntries(judged.map((x) => [x, 70]));
      const oneLiners = Object.fromEntries([...judged, "pace", "vocalVariety"].map((x) => [x, "ok"]));
      return new Response(
        JSON.stringify({ scores, oneLiners, drill: "Record it again.", scoreVersion: 2, tighten: { quote: "q", rewrite: "r" }, hardToCatch: [], articulation: 70, cleanSpeechSeconds: 1, confidenceLabel: "Steady", confidenceNote: "", wpmOverTime: [] }),
        { status: 200 },
      );
    });
    await requestReport({
      lang: "en",
      promptTitle: "t",
      promptText: "p",
      transcript: "some words",
      durationSec: 60,
      metrics: metrics({ volume: { mean: 0.2, std: 0.1, score: 90 } }),
    });
    expect(sent!.metrics.volume).toBeUndefined();
    expect(sent!.metrics.durationSec).toBeUndefined();
    expect(sent!.metrics.wpm).toBe(120);
  });
});
