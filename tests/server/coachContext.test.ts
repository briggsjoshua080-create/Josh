import { describe, it, expect } from "vitest";
import { validate, buildUserMessage, REPORT_SCHEMA, SYSTEM_PROMPT } from "../../server/coach";

const base = () => ({
  lang: "en" as const,
  transcript: "this is a perfectly ordinary spoken transcript with enough words in it",
  promptTitle: "Introduce yourself",
  promptText: "Tell us who you are in ninety seconds.",
  durationSec: 30,
  metrics: { wpm: 130, wordCount: 65 },
});

const history = () => [
  { daysAgo: 1, title: "Pitch in one minute", overall: 72, fixes: ["You buried the ask. Say it in the first sentence.", "Too many fillers. Pause instead."] },
  { daysAgo: 3, title: "Toast", overall: 64, fixes: ["Your ending trailed off. Finish on the strongest line."] },
];

describe("coach request context (target length, category, history)", () => {
  it("accepts a request with scenario context and history", () => {
    const req = { ...base(), scenario: { category: "business", difficulty: 2, targetSec: [45, 90] }, history: history() };
    expect(validate(req)).not.toBeNull();
  });

  it("still accepts a request with neither (old clients, first-ever session)", () => {
    expect(validate(base())).not.toBeNull();
    expect(validate({ ...base(), history: [] })).not.toBeNull();
  });

  it("rejects more than three history entries", () => {
    const four = [...history(), ...history()];
    expect(validate({ ...base(), history: four })).toBeNull();
  });

  it("rejects oversized history text, which is interpolated into a paid call", () => {
    const fat = [{ daysAgo: 1, title: "x".repeat(201), overall: 70, fixes: ["ok"] }];
    expect(validate({ ...base(), history: fat })).toBeNull();
    const fatFix = [{ daysAgo: 1, title: "t", overall: 70, fixes: ["x".repeat(401)] }];
    expect(validate({ ...base(), history: fatFix })).toBeNull();
    const manyFixes = [{ daysAgo: 1, title: "t", overall: 70, fixes: ["a", "b", "c"] }];
    expect(validate({ ...base(), history: manyFixes })).toBeNull();
  });

  it("rejects malformed history and scenario shapes", () => {
    expect(validate({ ...base(), history: "nope" })).toBeNull();
    expect(validate({ ...base(), history: [{ daysAgo: "x", title: "t", overall: 1, fixes: [] }] })).toBeNull();
    expect(validate({ ...base(), scenario: { category: "business", difficulty: 2, targetSec: [90, 45] } })).toBeNull();
    expect(validate({ ...base(), scenario: { category: "x".repeat(50), difficulty: 2, targetSec: [45, 90] } })).toBeNull();
    expect(validate({ ...base(), scenario: { category: "business", difficulty: 9, targetSec: [45, 90] } })).toBeNull();
  });

  it("puts the target length and how far off the take was into the message", () => {
    const req = validate({ ...base(), scenario: { category: "business", difficulty: 2, targetSec: [120, 180] } })!;
    const msg = buildUserMessage(req);
    expect(msg).toContain("TARGET LENGTH: 120–180 s");
    expect(msg).toContain("business");
    expect(msg).toContain("difficulty 2 of 3");
    // 30s recorded against a 120s minimum is the whole point of sending it.
    expect(msg).toContain("RECORDED: 30 s");
  });

  it("lists previous sessions newest first with their fixes", () => {
    const req = validate({ ...base(), history: history() })!;
    const msg = buildUserMessage(req);
    expect(msg).toContain("PREVIOUS SESSIONS");
    expect(msg).toContain("1 day ago");
    expect(msg).toContain("Pitch in one minute");
    expect(msg).toContain("You buried the ask.");
    expect(msg.indexOf("Pitch in one minute")).toBeLessThan(msg.indexOf("Toast"));
  });

  it("omits both blocks when there is nothing to say", () => {
    const msg = buildUserMessage(validate(base())!);
    expect(msg).not.toContain("TARGET LENGTH");
    expect(msg).not.toContain("PREVIOUS SESSIONS");
  });

  it("asks the model for a progressNote, as a required (possibly empty) string", () => {
    expect(REPORT_SCHEMA.required).toContain("progressNote");
    expect(REPORT_SCHEMA.properties.progressNote.type).toBe("string");
  });

  it("tells the model in both languages how to use the new context", () => {
    for (const lang of ["en", "de"] as const) {
      expect(SYSTEM_PROMPT[lang]).toContain("progressNote");
      expect(SYSTEM_PROMPT[lang]).toContain("TARGET LENGTH");
      expect(SYSTEM_PROMPT[lang]).toContain("PREVIOUS SESSIONS");
    }
  });
});

describe("drill in the history", () => {
  it("accepts a drill and prints it under its session for the coach", () => {
    const h = [{ daysAgo: 1, title: "t", overall: 70, fixes: ["a b"], drill: "Open with your point." }];
    const req = validate({ ...base(), history: h });
    expect(req).not.toBeNull();
    expect(buildUserMessage(req!)).toContain("  drill: Open with your point.");
  });

  it("rejects an oversized drill, which is interpolated into a paid call", () => {
    const h = [{ daysAgo: 1, title: "t", overall: 70, fixes: ["a"], drill: "x".repeat(401) }];
    expect(validate({ ...base(), history: h })).toBeNull();
  });
});
