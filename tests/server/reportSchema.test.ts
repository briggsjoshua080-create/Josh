import { describe, expect, it } from "vitest";
import { REPORT_SCHEMA, normalizeReport } from "../../server/coach";

/**
 * Anthropic's structured-output mode rejects a schema using numeric bounds —
 * "For 'integer' type, properties maximum, minimum are not supported" — and
 * answers every request with a 400. In production that was every coach call.
 */
const UNSUPPORTED = ["minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "multipleOf", "minLength", "maxLength"];

function keywordsUsed(node: unknown, found = new Set<string>()): Set<string> {
  if (Array.isArray(node)) node.forEach((n) => keywordsUsed(n, found));
  else if (typeof node === "object" && node !== null) {
    for (const [k, v] of Object.entries(node)) {
      // Property names are data, not schema keywords: only look at keys whose
      // value is a keyword position, i.e. skip descending *through* "properties".
      if (UNSUPPORTED.includes(k) && typeof v !== "object") found.add(k);
      keywordsUsed(v, found);
    }
  }
  return found;
}

describe("REPORT_SCHEMA", () => {
  it("uses no keyword Anthropic's structured output rejects", () => {
    expect([...keywordsUsed(REPORT_SCHEMA)]).toEqual([]);
  });
});

describe("normalizeReport", () => {
  const report = {
    scores: { clarity: 140, confidence: -5, structure: 70.6, pace: 70, fluency: 70, wordPower: 70, conciseness: 70, engagement: 70 },
    articulation: 250,
    cleanSpeechSeconds: -3,
    tighten: { quote: "q", rewrite: "r" },
  };

  it("clamps scores and articulation into 0-100 as whole numbers", () => {
    const out = normalizeReport(structuredClone(report)) as typeof report;
    expect(out.scores.clarity).toBe(100);
    expect(out.scores.confidence).toBe(0);
    expect(out.scores.structure).toBe(71);
    expect(out.articulation).toBe(100);
  });

  it("clamps the clean-speech seconds into 0-3600", () => {
    expect((normalizeReport(structuredClone(report)) as typeof report).cleanSpeechSeconds).toBe(0);
    expect((normalizeReport({ ...structuredClone(report), cleanSpeechSeconds: 99999 }) as typeof report).cleanSpeechSeconds).toBe(3600);
  });

  it("leaves everything else untouched", () => {
    expect((normalizeReport(structuredClone(report)) as typeof report).tighten).toEqual({ quote: "q", rewrite: "r" });
  });

  it("passes a non-object through so the client's own check rejects it", () => {
    expect(normalizeReport(null)).toBeNull();
    expect(normalizeReport("x")).toBe("x");
  });
});
