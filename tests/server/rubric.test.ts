import { describe, expect, it } from "vitest";
import {
  EVIDENCE_MAX_WORDS,
  RUBRIC,
  RUBRIC_METRICS,
  RUBRIC_SCORE_ALL_PASSED,
  RUBRIC_SCORE_NONE_PASSED,
  RubricError,
  checkPassed,
  rubricPrompt,
  scoreFromShare,
  scoreMetric,
  trimEvidence,
} from "../../server/rubric";
import { SYSTEM_PROMPT } from "../../server/coach";
import { AI_JUDGED_KEYS } from "@/lib/types";

/** `passes` of the metric's checks pass (the first ones), each with a quote. */
function result(metric: (typeof RUBRIC_METRICS)[number], passes: number, evidence = "a quote") {
  return Object.fromEntries(RUBRIC[metric].map((d, i) => [d.id, { evidence, pass: i < passes }]));
}

describe("the rubric", () => {
  it("gives every AI-judged metric 3 to 4 checks with unique ids", () => {
    for (const metric of RUBRIC_METRICS) {
      const ids = RUBRIC[metric].map((d) => d.id);
      expect(ids.length).toBeGreaterThanOrEqual(3);
      expect(ids.length).toBeLessThanOrEqual(4);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("judges exactly the metrics the client expects from the AI (pace is on-device)", () => {
    expect([...RUBRIC_METRICS].sort()).toEqual([...AI_JUDGED_KEYS].sort());
    expect(RUBRIC_METRICS).not.toContain("pace");
  });

  it("has the checks the brief asks for", () => {
    const ids = (m: (typeof RUBRIC_METRICS)[number]) => RUBRIC[m].map((d) => d.id);
    expect(ids("message")).toEqual(["answers", "one_point", "supports", "repeats"]);
    expect(ids("structure")).toContain("hook");
    expect(ids("structure")).toContain("close");
    expect(ids("engagement")).toContain("concrete");
    expect(ids("conciseness")).toContain("no_cuts");
    expect(ids("conciseness")).toContain("no_repeats");
    expect(ids("audienceFocus")).toContain("you_language");
  });

  it("prints every check, in both languages, into the system prompt", () => {
    for (const lang of ["en", "de"] as const) {
      for (const metric of RUBRIC_METRICS) {
        for (const d of RUBRIC[metric]) {
          expect(SYSTEM_PROMPT[lang]).toContain(`${d.id}: ${d[lang]}`);
        }
      }
    }
  });

  it("is translated: no German check equals its English one", () => {
    for (const metric of RUBRIC_METRICS) for (const d of RUBRIC[metric]) expect(d.de).not.toBe(d.en);
  });

  it("puts the evidence-first rule into both prompts", () => {
    expect(SYSTEM_PROMPT.en).toMatch(/"evidence" FIRST/);
    expect(SYSTEM_PROMPT.en).toMatch(/fewer than 15 words/);
    expect(SYSTEM_PROMPT.de).toMatch(/ZUERST "evidence"/);
    expect(SYSTEM_PROMPT.de).toMatch(/weniger als 15 Wörter/);
  });

  it("renders as a numbered list per metric", () => {
    expect(rubricPrompt("en")).toMatch(/• "message":\n {4}1\. answers:/);
  });
});

describe("scoreFromShare", () => {
  it("maps none passed to the floor and all passed to the ceiling, linearly between", () => {
    expect(scoreFromShare(0, 4)).toBe(RUBRIC_SCORE_NONE_PASSED);
    expect(scoreFromShare(4, 4)).toBe(RUBRIC_SCORE_ALL_PASSED);
    expect(scoreFromShare(2, 4)).toBe(63); // 30 + 65 × ½ = 62.5
    expect(scoreFromShare(1, 3)).toBe(52); // 30 + 65 × ⅓ = 51.7
    expect(scoreFromShare(2, 3)).toBe(73); // 30 + 65 × ⅔ = 73.3
    expect(scoreFromShare(3, 4)).toBe(79); // 30 + 65 × ¾ = 78.75
  });

  it("never leaves 0–100", () => {
    expect(scoreFromShare(9, 4)).toBe(RUBRIC_SCORE_ALL_PASSED);
    expect(scoreFromShare(-3, 4)).toBe(RUBRIC_SCORE_NONE_PASSED);
  });

  it("refuses an empty check list", () => {
    expect(() => scoreFromShare(0, 0)).toThrow(RubricError);
  });
});

describe("checkPassed", () => {
  it("counts a yes with a quote", () => {
    expect(checkPassed({ evidence: "we start here", pass: true })).toBe(true);
  });

  it("counts a yes without a quote as a no", () => {
    expect(checkPassed({ evidence: "", pass: true })).toBe(false);
    expect(checkPassed({ evidence: "   ", pass: true })).toBe(false);
  });

  it("counts a no as a no, and junk as a no", () => {
    expect(checkPassed({ evidence: "quote", pass: false })).toBe(false);
    expect(checkPassed(null)).toBe(false);
    expect(checkPassed("yes")).toBe(false);
  });
});

describe("scoreMetric", () => {
  it("scores by the share of passed checks", () => {
    expect(scoreMetric("message", result("message", 4))).toBe(95);
    expect(scoreMetric("message", result("message", 2))).toBe(63);
    expect(scoreMetric("message", result("message", 0))).toBe(30);
    expect(scoreMetric("clarity", result("clarity", 3))).toBe(79);
  });

  it("scores evidence-less yeses as no", () => {
    expect(scoreMetric("message", result("message", 4, ""))).toBe(30);
  });

  it("throws on a missing check instead of scoring it as a fail", () => {
    const r = result("structure", 3) as Record<string, unknown>;
    delete r.close;
    expect(() => scoreMetric("structure", r)).toThrow(RubricError);
  });

  it("throws on a missing metric, a non-boolean verdict or non-string evidence", () => {
    expect(() => scoreMetric("clarity", undefined)).toThrow(RubricError);
    const r = result("clarity", 2) as Record<string, { evidence: unknown; pass: unknown }>;
    r.precise.pass = "true";
    expect(() => scoreMetric("clarity", r)).toThrow(RubricError);
    r.precise.pass = true;
    r.precise.evidence = 5;
    expect(() => scoreMetric("clarity", r)).toThrow(RubricError);
  });
});

describe("trimEvidence", () => {
  it("keeps a short quote as it is, collapsing stray whitespace", () => {
    expect(trimEvidence("  we  start here ")).toBe("we start here");
  });

  it("cuts a long quote to the word limit", () => {
    const long = Array.from({ length: 40 }, (_, i) => `w${i}`).join(" ");
    expect(trimEvidence(long).split(" ")).toHaveLength(EVIDENCE_MAX_WORDS);
  });
});
