import { describe, it, expect } from "vitest";
import { FILLERS, HEDGES, countFillers, countHedges } from "@/lib/metrics";
import { SYSTEM_PROMPT } from "../../server/coach";
import type { Lang, SpeechSegment } from "@/lib/types";

const seg = (text: string): SpeechSegment => ({ text, t: 0 });

describe("one phrase, one penalty", () => {
  for (const lang of ["en", "de"] as Lang[]) {
    it(`no ${lang} phrase is both a filler and a hedge`, () => {
      // A phrase in both lists was charged to Fluency (as a filler) and to
      // Confidence (as a hedge) for the same utterance.
      const fillers = [...FILLERS[lang].single, ...FILLERS[lang].multi, ...FILLERS[lang].segmentInitial];
      const hedges = [...HEDGES[lang].single, ...HEDGES[lang].multi];
      expect(fillers.filter((f) => hedges.includes(f))).toEqual([]);
    });
  }

  it("counts 'kind of' once, as a hedge", () => {
    const segments = [seg("it was kind of hard and sort of long")];
    expect(countFillers(segments, "en").total).toBe(0);
    expect(countHedges(segments, "en").total).toBe(2);
  });

  it("counts 'irgendwie' and 'oder so' once, as hedges", () => {
    const segments = [seg("das war irgendwie schwer oder so")];
    expect(countFillers(segments, "de").total).toBe(0);
    expect(countHedges(segments, "de").total).toBe(2);
  });

  it("still counts real fillers that are not hedges", () => {
    expect(countFillers([seg("you know I mean um basically")], "en").total).toBe(4);
  });
});

describe("the coach is not asked to re-penalise what the app already scored", () => {
  it("is told hedges are penalised separately, so confidence ignores them (en)", () => {
    expect(SYSTEM_PROMPT.en).toMatch(/penalised separately/);
  });

  it("is told hedges are penalised separately, so confidence ignores them (de)", () => {
    expect(SYSTEM_PROMPT.de).toMatch(/separat abgezogen/);
  });

  it("is told fluency excludes the fillers and repetitions the app already weights (en)", () => {
    expect(SYSTEM_PROMPT.en).toMatch(/do not count them again/i);
  });

  it("is told fluency excludes the fillers and repetitions the app already weights (de)", () => {
    expect(SYSTEM_PROMPT.de).toMatch(/nicht noch einmal/i);
  });
});
