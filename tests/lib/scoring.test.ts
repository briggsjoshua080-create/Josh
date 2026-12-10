import { describe, expect, it } from "vitest";
import {
  CONTENT_KEYS,
  DAILY_PRACTICE_BONUS_XP,
  DELIVERY_KEYS,
  DELIVERY_WEIGHT,
  DELIVERY_WEIGHT_BY_CATEGORY,
  HEDGE_PENALTY_MAX,
  IMPROVEMENT_BONUS_XP,
  RECENT_MIN,
  SCORE_VERSION,
  SOFTENER_PENALTY_MAX,
  computeEight,
  deliveryWeightFor,
  overallFromEight,
  progressFromSessions,
  recentForm,
  rollingOverall,
  scoredRefs,
  trendVsRecent,
  unscorableMetrics,
  xpBreakdown,
  xpForScore,
  type ScoredRef,
} from "@/lib/progression";
import { LEGACY_METRIC_KEYS, METRIC_KEYS, scoreOf, type AiReport, type EightScores, type Metrics, type Session } from "@/lib/types";
import { RUBRIC, RUBRIC_METRICS, scoreMetric } from "../../server/rubric";
import { SCORE_VERSION as SERVER_SCORE_VERSION } from "../../server/coach";

const eight = (over: Partial<EightScores> = {}): EightScores => ({
  pace: 100,
  fluency: 90,
  confidence: 80,
  vocalVariety: null,
  clarity: 70,
  message: 60,
  structure: 80,
  conciseness: 70,
  wordPower: 60,
  engagement: 90,
  audienceFocus: 50,
  ...over,
});

/** Overall for a take with no measurable voice: the Phase 1 examples below have no vocal variety. */
const overall = (scores: EightScores, unscorable: Parameters<typeof overallFromEight>[1] = [], opts: Parameters<typeof overallFromEight>[2] = {}) =>
  overallFromEight(scores, ["vocalVariety", ...unscorable], opts);

describe("scoring version", () => {
  it("client and server agree on it", () => {
    expect(SCORE_VERSION).toBe(SERVER_SCORE_VERSION);
  });
});

describe("Delivery / Content split", () => {
  it("puts pace, fluency and confidence in Delivery and every other metric in Content", () => {
    expect([...DELIVERY_KEYS].sort()).toEqual(["confidence", "fluency", "pace", "vocalVariety"]);
    expect(CONTENT_KEYS).toHaveLength(METRIC_KEYS.length - DELIVERY_KEYS.length);
    for (const k of METRIC_KEYS) expect(DELIVERY_KEYS.includes(k) !== CONTENT_KEYS.includes(k)).toBe(true);
  });

  it("weighs Delivery 0.4 and Content 0.6 by default", () => {
    expect(DELIVERY_WEIGHT).toBe(0.4);
    expect(deliveryWeightFor()).toBe(0.4);
    expect(deliveryWeightFor("storytelling")).toBe(0.4);
  });
});

describe("overallFromEight (scoreVersion 2)", () => {
  it("worked example: delivery 90, content 68.57 → 77", () => {
    // Delivery = (100 + 90 + 80) / 3 = 90
    // Content  = (70 + 60 + 80 + 70 + 60 + 90 + 50) / 7 = 480 / 7 = 68.571…
    // Overall  = 0.4 × 90 + 0.6 × 68.571… = 36 + 41.143 = 77.143 → 77
    expect(overall(eight())).toBe(77);
    expect(xpForScore(77)).toBe(593); // round(5929 / 10)
  });

  it("gives Content 60% of the overall as a group: ten points off all of it costs six", () => {
    const flat = { pace: 70, fluency: 70, confidence: 70, clarity: 70, message: 70, structure: 70, conciseness: 70, wordPower: 70, engagement: 70, audienceFocus: 70 };
    expect(overall(eight(flat))).toBe(70);
    const lowDelivery = overall(eight({ ...flat, pace: 60, fluency: 60, confidence: 60 }))!;
    const lowContent = overall(
      eight({ ...flat, clarity: 60, message: 60, structure: 60, conciseness: 60, wordPower: 60, engagement: 60, audienceFocus: 60 }),
    )!;
    expect(70 - lowDelivery).toBe(4);
    expect(70 - lowContent).toBe(6);
  });

  it("per metric, though, a Delivery metric (1 of 3) weighs more than a Content one (1 of 7)", () => {
    // Documented on purpose: with 3 Delivery and 7 Content metrics, 0.4/0.6 gives
    // each Delivery metric 0.133 and each Content metric 0.086. Tune
    // DELIVERY_WEIGHT if Pace should count for less than Structure.
    const flat = { pace: 70, fluency: 70, confidence: 70, clarity: 70, message: 70, structure: 70, conciseness: 70, wordPower: 70, engagement: 70, audienceFocus: 70 };
    const oneDeliveryDown = overall(eight({ ...flat, pace: 20 }))!; // −50 × 0.133 = −6.7
    const oneContentDown = overall(eight({ ...flat, message: 20 }))!; // −50 × 0.086 = −4.3
    expect(oneDeliveryDown).toBeLessThan(oneContentDown);
  });

  it("lets a pitch-like category lean further on Content", () => {
    const polishedButEmpty = eight({ pace: 100, fluency: 100, confidence: 100, clarity: 40, message: 40, structure: 40, conciseness: 40, wordPower: 40, engagement: 40, audienceFocus: 40 });
    const base = overall(polishedButEmpty)!;
    const persuasion = overall(polishedButEmpty, [], { category: "persuasion" })!;
    expect(DELIVERY_WEIGHT_BY_CATEGORY.persuasion).toBe(0.3);
    expect(base).toBe(64); // 0.4 × 100 + 0.6 × 40
    expect(persuasion).toBe(58); // 0.3 × 100 + 0.7 × 40
  });

  it("averages only the Delivery metrics that exist when pace is missing (typed answers)", () => {
    const typed = eight({ pace: null });
    expect(overall(typed)).toBeNull(); // pace pending, not unscorable
    // Delivery = (90 + 80) / 2 = 85; content 68.571 → 0.4 × 85 + 0.6 × 68.571 = 75.143
    expect(overall(typed, ["pace"])).toBe(75);
  });

  it("stays null while any scorable metric is pending", () => {
    expect(overall(eight({ audienceFocus: null }))).toBeNull();
    expect(overall(eight({ confidence: null }))).toBeNull();
  });

  it("scores a session whose scores lack the newer keys as pending, not as zero", () => {
    const legacyShape = { ...eight() } as Partial<EightScores>;
    delete legacyShape.message;
    expect(overall(legacyShape as EightScores)).toBeNull();
  });
});

describe("overallFromEight (scoreVersion 1, stored sessions)", () => {
  it("keeps the old equal mean of the original eight, ignoring the newer metrics", () => {
    const stored = { ...eight() } as Partial<EightScores>;
    delete stored.message;
    delete stored.audienceFocus;
    // clarity 70, confidence 80, structure 80, pace 100, fluency 90, wordPower 60, conciseness 70, engagement 90 → 640 / 8 = 80
    expect(overall(stored as EightScores, [], { version: 1 })).toBe(80);
    expect(LEGACY_METRIC_KEYS).toHaveLength(8);
  });

  it("a typed legacy session still scores from seven", () => {
    const stored = { ...eight({ pace: null }) } as Partial<EightScores>;
    delete stored.message;
    delete stored.audienceFocus;
    expect(overall(stored as EightScores, ["pace"], { version: 1 })).toBe(77); // 540 / 7
  });

  it("reads a missing key as null", () => {
    expect(scoreOf({}, "message")).toBeNull();
    expect(scoreOf({ message: 12 }, "message")).toBe(12);
  });
});

/** A report whose rubric has `passes[metric]` checks passed, scored through the real rubric. */
function reportFromPasses(passes: Record<string, number>): AiReport {
  const scores: Record<string, number> = {};
  for (const m of RUBRIC_METRICS) {
    const checks = Object.fromEntries(RUBRIC[m].map((d, i) => [d.id, { evidence: "q", pass: i < passes[m] }]));
    scores[m] = scoreMetric(m, checks);
  }
  return {
    scores,
    oneLiners: {},
    tighten: { quote: "q", rewrite: "r" },
    hardToCatch: [],
    cleanSpeechSeconds: 10,
    articulation: 80,
    confidenceLabel: "Steady",
    confidenceNote: "",
    wpmOverTime: [],
    scoreVersion: 2,
    drill: "x",
  };
}

const metrics = (over: Partial<Metrics> = {}): Metrics => ({
  durationSec: 60,
  wordCount: 140,
  wpm: 140,
  fillers: { total: 2, perMin: 2, counts: {} },
  repetitions: { count: 0, examples: [] },
  pauses: { count: 1, longestMs: 1600 },
  vocab: { unique: 90, ttr: 0.6, avgWordLen: 4.6 },
  hedges: { total: 1, perMin: 1, counts: { maybe: 1 } },
  softeners: { total: 1, perMin: 1, counts: { just: 1 } },
  paceScore: 90,
  fillerScore: 80,
  fluencyScore: 90,
  ...over,
});

describe("full worked example, end to end", () => {
  // fluency 2/3 → 73, confidence 2/3 → 73, clarity 3/4 → 79, message 2/4 → 63,
  // structure 3/4 → 79, conciseness 3/3 → 95, wordPower 2/4 → 63, engagement 2/3 → 73,
  // audienceFocus 1/3 → 52 (the rubric's own mapping).
  const report = reportFromPasses({
    fluency: 2,
    confidence: 2,
    clarity: 3,
    message: 2,
    structure: 3,
    conciseness: 3,
    wordPower: 2,
    engagement: 2,
    audienceFocus: 1,
  });

  it("derives the rubric scores", () => {
    expect(report.scores).toMatchObject({ fluency: 73, confidence: 73, clarity: 79, message: 63, structure: 79, conciseness: 95, wordPower: 63, engagement: 73, audienceFocus: 52 });
  });

  it("blends them with the on-device numbers", () => {
    const scores = computeEight(metrics(), report);
    // pace is on-device: 90
    expect(scores.pace).toBe(90);
    // fluency = 0.7 × mean(80, 90) + 0.3 × 73 = 59.5 + 21.9 = 81.4 → 81
    expect(scores.fluency).toBe(81);
    // confidence = 73 − hedges 1/min × 3 − softeners 1/min × 2 = 68
    expect(scores.confidence).toBe(68);
    expect(scores).toMatchObject({ clarity: 79, message: 63, structure: 79, conciseness: 95, wordPower: 63, engagement: 73, audienceFocus: 52 });
  });

  it("makes an overall of 75, a B, worth 563 XP plus the daily bonus", () => {
    const scores = computeEight(metrics(), report);
    // Delivery = (90 + 81 + 68) / 3 = 79.667; Content = (79 + 63 + 79 + 95 + 63 + 73 + 52) / 7 = 72
    // Overall  = 0.4 × 79.667 + 0.6 × 72 = 31.867 + 43.2 = 75.07 → 75
    const total = overall(scores)!;
    expect(total).toBe(75);
    const xp = xpBreakdown({ overall: total, wordOfDayUsed: false, session: { startedAt: 1, dateISO: "2026-12-09" }, others: [] });
    expect(xp).toEqual({ base: 563, wordOfDay: 0, improvement: 0, daily: DAILY_PRACTICE_BONUS_XP, total: 563 + DAILY_PRACTICE_BONUS_XP });
  });
});

describe("computeEight penalties", () => {
  const report = reportFromPasses(Object.fromEntries(RUBRIC_METRICS.map((m) => [m, 99])));

  it("caps the hedge penalty at 20 and the softener penalty at 10", () => {
    const m = metrics({ hedges: { total: 50, perMin: 50, counts: {} }, softeners: { total: 50, perMin: 50, counts: {} } });
    expect(HEDGE_PENALTY_MAX).toBe(20);
    expect(SOFTENER_PENALTY_MAX).toBe(10);
    expect(computeEight(m, report).confidence).toBe(95 - 20 - 10);
  });

  it("charges nothing for softeners on a session that never measured them", () => {
    expect(computeEight(metrics({ softeners: undefined, hedges: { total: 0, perMin: 0, counts: {} } }), report).confidence).toBe(95);
  });

  it("leaves content and pace untouched by either penalty", () => {
    const s = computeEight(metrics({ softeners: { total: 9, perMin: 9, counts: {} } }), report);
    expect(s.clarity).toBe(95);
    expect(s.pace).toBe(90);
  });

  it("a typed take has no pace but still gets an overall from the rest", () => {
    const m = metrics({ typed: true });
    const s = computeEight(m, report);
    expect(s.pace).toBeNull();
    expect(overallFromEight(s, unscorableMetrics(m))).not.toBeNull();
  });
});

/* ————— XP bonuses ————— */

const day = (n: number) => `2026-12-${String(n).padStart(2, "0")}`;
const ref = (over: Partial<ScoredRef> & { n: number }): ScoredRef => ({
  id: over.n,
  startedAt: over.n * 1000,
  dateISO: day(over.n),
  overall: 70,
  version: SCORE_VERSION,
  ...over,
});

describe("recentForm", () => {
  const others = [ref({ n: 1, overall: 60 }), ref({ n: 2, overall: 70 }), ref({ n: 3, overall: 80 }), ref({ n: 4, overall: 90 })];

  it("averages the last three scored sessions before this one", () => {
    expect(recentForm(others, { startedAt: 5000 })).toEqual({ average: 80, count: 3 }); // (70 + 80 + 90) / 3
    expect(recentForm(others, { startedAt: 2500 })).toEqual({ average: 65, count: 2 }); // (60 + 70) / 2
  });

  it("needs at least RECENT_MIN earlier sessions", () => {
    expect(RECENT_MIN).toBe(2);
    expect(recentForm(others, { startedAt: 1500 })).toBeNull();
  });

  it("never mixes in sessions scored under older rules", () => {
    const mixed = [ref({ n: 1, version: 1, overall: 20 }), ref({ n: 2, version: 1, overall: 20 }), ref({ n: 3, overall: 80 }), ref({ n: 4, overall: 90 })];
    expect(recentForm(mixed, { startedAt: 5000 })).toEqual({ average: 85, count: 2 });
  });

  it("ignores the session itself", () => {
    expect(recentForm([...others, ref({ n: 5, overall: 10 })], { startedAt: 5000, id: 5 })?.average).toBe(80);
  });
});

describe("xpBreakdown", () => {
  const history = [ref({ n: 1, overall: 70 }), ref({ n: 2, overall: 70 }), ref({ n: 3, overall: 70 })];
  const today = { startedAt: 10_000, dateISO: day(10) };

  it("keeps XP = round(overall² ÷ 10) as the base", () => {
    expect(xpBreakdown({ overall: 80, wordOfDayUsed: false, session: today, others: [] }).base).toBe(640);
  });

  it("pays the improvement bonus at 3 points over recent form, not at 2", () => {
    expect(xpBreakdown({ overall: 73, wordOfDayUsed: false, session: today, others: history }).improvement).toBe(IMPROVEMENT_BONUS_XP);
    expect(xpBreakdown({ overall: 72, wordOfDayUsed: false, session: today, others: history }).improvement).toBe(0);
  });

  it("pays no improvement bonus without enough history", () => {
    expect(xpBreakdown({ overall: 99, wordOfDayUsed: false, session: today, others: [history[0]] }).improvement).toBe(0);
  });

  it("adds the word-of-day bonus on top", () => {
    const withWord = xpBreakdown({ overall: 80, wordOfDayUsed: true, session: today, others: [] });
    expect(withWord.wordOfDay).toBe(20);
    expect(withWord.total).toBe(640 + 20 + DAILY_PRACTICE_BONUS_XP);
  });

  it("pays the daily bonus once per day: a second take the same day gets none", () => {
    const first = xpBreakdown({ overall: 80, wordOfDayUsed: false, session: today, others: history });
    expect(first.daily).toBe(DAILY_PRACTICE_BONUS_XP);
    const paidToday = ref({ n: 10, startedAt: 9_000, overall: 80, bonuses: { daily: first.daily, improvement: first.improvement } });
    const second = xpBreakdown({ overall: 90, wordOfDayUsed: false, session: { startedAt: 10_000, dateISO: day(10), id: 11 }, others: [...history, paidToday] });
    expect(second.daily).toBe(0);
    expect(second.improvement).toBe(0); // 90 is far above recent form, but today's bonus is spent
  });

  it("pays again the next day", () => {
    const paidYesterday = ref({ n: 9, startedAt: 9_000, bonuses: { daily: DAILY_PRACTICE_BONUS_XP, improvement: IMPROVEMENT_BONUS_XP } });
    const next = xpBreakdown({ overall: 90, wordOfDayUsed: false, session: today, others: [...history, paidYesterday] });
    expect(next.daily).toBe(DAILY_PRACTICE_BONUS_XP);
    expect(next.improvement).toBe(IMPROVEMENT_BONUS_XP);
  });

  it("re-analysing the same session does not count its own earlier payment against it", () => {
    const self = ref({ n: 10, startedAt: 10_000, bonuses: { daily: DAILY_PRACTICE_BONUS_XP } });
    const again = xpBreakdown({ overall: 80, wordOfDayUsed: false, session: { startedAt: 10_000, dateISO: day(10), id: 10 }, others: [self] });
    expect(again.daily).toBe(DAILY_PRACTICE_BONUS_XP);
  });
});

describe("scoredRefs and progressFromSessions", () => {
  const session = (id: number, over: Partial<Session> = {}): Session =>
    ({
      id,
      kind: "scenario",
      refId: "x",
      lang: "en",
      dateISO: day(id),
      startedAt: id * 1000,
      durationSec: 60,
      transcript: "",
      segments: [],
      metrics: metrics(),
      ai: null,
      scores: {} as Session["scores"],
      promptTitle: "",
      promptText: "",
      progress: { scores: eight(), overallScore: 77, xpEarned: 600, wordOfDayUsed: false, wpm: 140, xpPending: false, scoreVersion: 2, bonuses: { daily: 15 } },
      ...over,
    }) as Session;

  it("lists only analysed sessions, and reads a missing version as 1", () => {
    const legacy = session(2, { progress: { scores: eight(), overallScore: 80, xpEarned: 640, wordOfDayUsed: false, wpm: 140, xpPending: false } });
    const pending = session(3, { progress: { scores: eight(), overallScore: null, xpEarned: 0, wordOfDayUsed: false, wpm: 140, xpPending: true } });
    const refs = scoredRefs([session(1), legacy, pending]);
    expect(refs.map((r) => [r.id, r.version])).toEqual([[1, 2], [2, 1]]);
    expect(refs[0].bonuses).toEqual({ daily: 15 });
  });

  it("totals the stored XP — bonuses are already inside xpEarned, never added twice", () => {
    expect(progressFromSessions([session(1), session(2)]).cumulativeXp).toBe(1200);
  });
});

describe("trendVsRecent", () => {
  const others = [ref({ n: 1, overall: 70 }), ref({ n: 2, overall: 74 }), ref({ n: 3, overall: 78 })];

  it("is whole points against the mean of the last three", () => {
    expect(trendVsRecent(80, others, { startedAt: 9_000 })).toEqual({ delta: 6, count: 3 });
    expect(trendVsRecent(70, others, { startedAt: 9_000 })).toEqual({ delta: -4, count: 3 });
  });

  it("is null without a baseline", () => {
    expect(trendVsRecent(80, [], { startedAt: 9_000 })).toBeNull();
  });
});

describe("rollingOverall", () => {
  it("averages the last ten, or all if fewer", () => {
    expect(rollingOverall([60, 80])).toBe(70);
    expect(rollingOverall([...Array.from({ length: 10 }, () => 50), 100])).toBe(55); // (9 × 50 + 100) / 10
    expect(rollingOverall([])).toBeNull();
  });

  it("one take over the 79/80 edge moves a ten-session average by a tenth of it", () => {
    const nine = Array.from({ length: 9 }, () => 79);
    expect(rollingOverall([...nine, 79])).toBe(79);
    expect(rollingOverall([...nine, 80])).toBe(79);
  });
});
