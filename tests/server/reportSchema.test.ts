import { describe, expect, it } from "vitest";
import { REPORT_SCHEMA, SCORE_VERSION, isCompleteReport, normalizeReport } from "../../server/coach";
import { RUBRIC, RUBRIC_METRICS, RubricError } from "../../server/rubric";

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

  it("asks for a rubric and a drill, and no typed-in scores", () => {
    expect(REPORT_SCHEMA.required).toContain("rubric");
    expect(REPORT_SCHEMA.required).toContain("drill");
    expect(REPORT_SCHEMA.required).not.toContain("scores");
  });

  it("is one flat list of checks, with the quote before the verdict and a small grammar", () => {
    const rubric = REPORT_SCHEMA.properties.rubric as unknown as {
      type: string;
      items: { required: string[]; properties: { check: { enum: string[] } } };
    };
    // Nested per-metric objects made the compiled grammar too large for the API.
    expect(rubric.type).toBe("array");
    // Key order is the generation order: the evidence is written before the verdict.
    expect(rubric.items.required).toEqual(["check", "evidence", "pass"]);
    expect(Object.keys(rubric.items.properties)).toEqual(["check", "evidence", "pass"]);
    const ids = RUBRIC_METRICS.flatMap((m) => RUBRIC[m].map((d) => d.id));
    expect(rubric.items.properties.check.enum).toEqual(ids);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("turns the flat list back into scores, and rejects a list that skips a check", () => {
    const list = RUBRIC_METRICS.flatMap((m) => RUBRIC[m].map((d) => ({ check: d.id, evidence: "a quote", pass: true })));
    const lines = Object.fromEntries(
      ["pace", "fluency", "confidence", "vocalVariety", "clarity", "message", "structure", "conciseness", "wordPower", "engagement", "audienceFocus"].map((k) => [k, "x"]),
    );
    const base = { oneLiners: lines, drill: "Do this.", articulation: 80, cleanSpeechSeconds: 5 };
    const out = normalizeReport({ ...base, rubric: list }) as { scores: Record<string, number> };
    expect(out.scores.clarity).toBe(95);
    expect(() => normalizeReport({ ...base, rubric: list.slice(1) })).toThrow(RubricError);
  });
});

/** A rubric where every check carries a quote and the given verdict. */
function rubricWith(pass: boolean | ((metric: string, id: string) => boolean)) {
  return Object.fromEntries(
    RUBRIC_METRICS.map((m) => [
      m,
      Object.fromEntries(RUBRIC[m].map((d) => [d.id, { evidence: "a verbatim quote", pass: typeof pass === "function" ? pass(m, d.id) : pass }])),
    ]),
  );
}

const lines = Object.fromEntries(
  [...RUBRIC_METRICS, "pace", "vocalVariety"].map((k) => [k, "One sentence."]),
);

describe("normalizeReport", () => {
  const base = () => ({
    rubric: rubricWith(true),
    oneLiners: { ...lines },
    drill: "Record it again and open with your point.",
    articulation: 250,
    cleanSpeechSeconds: -3,
    tighten: { quote: "q", rewrite: "r" },
  });

  it("derives every score from the rubric and stamps the score version", () => {
    const out = normalizeReport(base()) as { scores: Record<string, number>; scoreVersion: number };
    expect(out.scoreVersion).toBe(SCORE_VERSION);
    expect(Object.keys(out.scores).sort()).toEqual([...RUBRIC_METRICS].sort());
    expect(out.scores.message).toBe(95);
    // The model's own numbers are never needed, so pace is not scored here.
    expect(out.scores).not.toHaveProperty("pace");
  });

  it("clamps articulation into 0-100 and clean-speech seconds into 0-3600", () => {
    const out = normalizeReport(base()) as { articulation: number; cleanSpeechSeconds: number };
    expect(out.articulation).toBe(100);
    expect(out.cleanSpeechSeconds).toBe(0);
    expect((normalizeReport({ ...base(), cleanSpeechSeconds: 99999 }) as typeof out).cleanSpeechSeconds).toBe(3600);
  });

  it("trims over-long evidence to 15 words", () => {
    const r = base();
    r.rubric.message.answers.evidence = Array.from({ length: 30 }, (_, i) => `w${i}`).join(" ");
    const out = normalizeReport(r) as { rubric: typeof r.rubric };
    expect(out.rubric.message.answers.evidence.split(" ")).toHaveLength(15);
  });

  it("leaves everything else untouched", () => {
    expect((normalizeReport(base()) as { tighten: unknown }).tighten).toEqual({ quote: "q", rewrite: "r" });
  });

  it("passes a non-object through so the client's own check rejects it", () => {
    expect(normalizeReport(null)).toBeNull();
    expect(normalizeReport("x")).toBe("x");
  });

  it("throws when a check is missing: a half-filled rubric is a failed reply", () => {
    const r = base();
    delete (r.rubric.structure as Record<string, unknown>).close;
    expect(() => normalizeReport(r)).toThrow(RubricError);
  });

  it("throws when a verdict is not a boolean", () => {
    const r = base();
    (r.rubric.clarity.precise as { pass: unknown }).pass = "yes";
    expect(() => normalizeReport(r)).toThrow(RubricError);
  });
});

describe("isCompleteReport", () => {
  const good = () =>
    normalizeReport({ rubric: rubricWith(true), oneLiners: { ...lines }, drill: "Do this.", articulation: 80, cleanSpeechSeconds: 5 });

  it("accepts a complete reply", () => {
    expect(isCompleteReport(good())).toBe(true);
  });

  it("rejects a reply with no rubric (so no scores), however complete the rest", () => {
    expect(isCompleteReport(normalizeReport({ oneLiners: { ...lines }, drill: "x", scores: { clarity: 80 } }))).toBe(false);
  });

  it("rejects a reply missing a one-liner or the drill", () => {
    const noLine = good() as { oneLiners: Record<string, string> };
    delete noLine.oneLiners.audienceFocus;
    expect(isCompleteReport(noLine)).toBe(false);
    expect(isCompleteReport({ ...(good() as object), drill: "  " })).toBe(false);
  });
});
