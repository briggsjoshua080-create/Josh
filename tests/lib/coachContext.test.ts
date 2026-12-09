import { describe, it, expect } from "vitest";
import { buildCoachHistory, scenarioContext } from "@/lib/feedback";
import type { AiReport, Session } from "@/lib/types";
import { SCENARIOS } from "@/data/scenarios";

const DAY = 86_400_000;

function report(fixes: { issue: string; action: string }[]): AiReport {
  return {
    scores: { clarity: 70, confidence: 70, structure: 70, fluency: 70, wordPower: 70, conciseness: 70, engagement: 70, message: 70, audienceFocus: 70 },
    oneLiners: {},
    improvements: fixes,
    tighten: { quote: "", rewrite: "" },
    hardToCatch: [],
    cleanSpeechSeconds: 0,
    articulation: 70,
    confidenceLabel: "Steady",
    confidenceNote: "",
    wpmOverTime: [],
  };
}

function session(id: number, daysBeforeNow: number, rep: AiReport | null, overall: number | null = 70): Session {
  const startedAt = 1_800_000_000_000 - daysBeforeNow * DAY;
  return {
    id,
    kind: "scenario",
    refId: "x",
    lang: "en",
    dateISO: "2027-01-01",
    startedAt,
    durationSec: 60,
    transcript: "t",
    segments: [],
    metrics: {} as Session["metrics"],
    ai: null,
    scores: {} as Session["scores"],
    report: rep,
    progress: overall === null ? undefined : { scores: {} as never, overallScore: overall, xpEarned: 1, wordOfDayUsed: false, wpm: 100, xpPending: false },
    promptTitle: `Title ${id}`,
    promptText: "p",
  };
}

describe("buildCoachHistory", () => {
  const fix = [{ issue: "Issue A.", action: "Do B." }, { issue: "Issue C.", action: "Do D." }];

  it("returns the three most recent earlier analysed sessions, newest first", () => {
    const current = session(10, 0, null);
    const all = [session(1, 9, report(fix)), session(2, 7, report(fix)), session(3, 5, report(fix)), session(4, 2, report(fix)), current];
    const h = buildCoachHistory(all, current);
    expect(h.map((x) => x.title)).toEqual(["Title 4", "Title 3", "Title 2"]);
    expect(h[0].daysAgo).toBe(2);
  });

  it("skips sessions without a report, later sessions and the session itself", () => {
    const current = session(10, 5, null);
    const all = [session(1, 8, null), session(2, 6, report(fix)), session(3, 1, report(fix)), current];
    expect(buildCoachHistory(all, current).map((x) => x.title)).toEqual(["Title 2"]);
  });

  it("combines each fix's issue and action and keeps at most two", () => {
    const current = session(10, 0, null);
    const three = [...fix, { issue: "Issue E.", action: "Do F." }];
    const h = buildCoachHistory([session(1, 1, report(three)), current], current);
    expect(h[0].fixes).toEqual(["Issue A. Do B.", "Issue C. Do D."]);
  });

  it("carries the overall score, or null when unknown", () => {
    const current = session(10, 0, null);
    expect(buildCoachHistory([session(1, 1, report(fix), 81), current], current)[0].overall).toBe(81);
    expect(buildCoachHistory([session(1, 1, report(fix), null), current], current)[0].overall).toBeNull();
  });

  it("trims text to the server's ceilings so a long old report can't make the request invalid", () => {
    const current = session(10, 0, null);
    const long = [{ issue: "i".repeat(900), action: "a".repeat(900) }];
    const s = session(1, 1, report(long));
    s.promptTitle = "t".repeat(500);
    const h = buildCoachHistory([s, current], current);
    expect(h[0].title.length).toBeLessThanOrEqual(200);
    expect(h[0].fixes[0].length).toBeLessThanOrEqual(400);
  });

  it("ignores old reports that predate improvements", () => {
    const current = session(10, 0, null);
    const old = report([]);
    delete old.improvements;
    expect(buildCoachHistory([session(1, 1, old), current], current)).toEqual([]);
  });

  it("is empty for a first-ever session", () => {
    const current = session(1, 0, null);
    expect(buildCoachHistory([current], current)).toEqual([]);
  });
});

describe("scenarioContext", () => {
  it("finds category, difficulty and target length for a library scenario", () => {
    const s = SCENARIOS[0];
    expect(scenarioContext(s.id)).toEqual({ category: s.category, difficulty: s.difficulty, targetSec: s.targetSec });
  });

  it("is undefined for an id that no longer exists", () => {
    expect(scenarioContext("does-not-exist")).toBeUndefined();
  });
});

describe("the drill travels with the history", () => {
  it("is passed on from the most recent sessions' reports, capped", async () => {
    const { buildCoachHistory } = await import("@/lib/feedback");
    const session = (id: number, drill?: string) =>
      ({
        id,
        startedAt: id * 86_400_000,
        promptTitle: "t",
        progress: { overallScore: 70 },
        report: { improvements: [{ issue: "i", action: "a" }], drill },
      }) as never;
    const out = buildCoachHistory([session(1, "Open with your point."), session(2), session(3, "x".repeat(900))], session(4));
    expect(out[0].drill).toHaveLength(400);
    expect(out[1].drill).toBeUndefined();
    expect(out[2].drill).toBe("Open with your point.");
  });
});
