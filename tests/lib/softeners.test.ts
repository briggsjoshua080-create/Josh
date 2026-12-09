import { describe, expect, it } from "vitest";
import { FILLERS, HEDGES, SOFTENERS, computeMetrics, countFillers, countHedges, countSofteners } from "@/lib/metrics";
import type { Lang, SpeechSegment } from "@/lib/types";

const seg = (text: string): SpeechSegment => ({ text, t: 0 });
const soft = (text: string, lang: Lang = "en") => countSofteners([seg(text)], lang);

describe("softeners (English)", () => {
  it("counts 'just' in a weakening position", () => {
    expect(soft("I just wanted to say something").counts).toEqual({ just: 1 });
    expect(soft("it's just a small idea").counts).toEqual({ just: 1 });
    expect(soft("Just a quick question").counts).toEqual({ just: 1 });
    expect(soft("that is just my opinion").counts).toEqual({ just: 1 });
  });

  it("leaves 'just' alone where it means something else", () => {
    expect(soft("we arrived just in time").total).toBe(0);
    expect(soft("it works just like the old one").total).toBe(0);
    expect(soft("a just cause deserves support").total).toBe(0);
    expect(soft("just as promised").total).toBe(0);
  });

  it("counts 'sorry' and 'I was going to say' wherever they appear", () => {
    expect(soft("sorry but this matters").counts).toEqual({ sorry: 1 });
    expect(soft("I was going to say we should wait").counts).toEqual({ "i was going to say": 1 });
  });

  it("counts 'a little bit' as a softener, but not as a quantity", () => {
    expect(soft("it is a little bit expensive").counts).toEqual({ "a little bit": 1 });
    expect(soft("add a little bit of salt").total).toBe(0);
  });

  it("counts every occurrence", () => {
    expect(soft("I just think, sorry, I just wanted to ask").total).toBe(3);
  });

  it("counts the same over a split recognition segment", () => {
    const split = countSofteners([seg("it is a little"), seg("bit expensive")], "en").total;
    expect(split).toBe(1);
  });
});

describe("softeners (German)", () => {
  it("counts the apology phrases", () => {
    expect(soft("tut mir leid das war unklar", "de").counts).toEqual({ "tut mir leid": 1 });
    expect(soft("Entschuldigung ich muss kurz", "de").counts).toEqual({ entschuldigung: 1 });
  });

  it("counts 'nur' after 'ich wollte' and 'es ist', not in 'nicht nur' or 'nur wenn'", () => {
    expect(soft("ich wollte nur kurz etwas sagen", "de").counts).toEqual({ nur: 1 });
    expect(soft("es ist nur eine Idee", "de").counts).toEqual({ nur: 1 });
    expect(soft("das ist nicht nur schön sondern auch nützlich", "de").total).toBe(0);
    expect(soft("wir gehen nur wenn es regnet", "de").total).toBe(0);
    expect(soft("es ist nur noch eine Woche", "de").total).toBe(0);
  });

  it("counts 'eigentlich' except as a question particle", () => {
    expect(soft("das ist eigentlich ganz einfach", "de").counts).toEqual({ eigentlich: 1 });
    expect(soft("was ist das eigentlich", "de").total).toBe(0);
  });

  it("counts 'ein bisschen' before a verb or adjective, not before a noun", () => {
    expect(soft("das ist ein bisschen schwierig", "de").counts).toEqual({ "ein bisschen": 1 });
    expect(soft("ich brauche ein bisschen Zeit", "de").total).toBe(0);
  });
});

describe("one word, one charge", () => {
  for (const lang of ["en", "de"] as Lang[]) {
    it(`no ${lang} phrase is a softener and also a filler or a hedge`, () => {
      const soft = [...SOFTENERS[lang].always, ...SOFTENERS[lang].positional];
      const fillers = [...FILLERS[lang].single, ...FILLERS[lang].multi, ...FILLERS[lang].segmentInitial];
      const hedges = [...HEDGES[lang].single, ...HEDGES[lang].multi];
      expect(soft.filter((p) => fillers.includes(p))).toEqual([]);
      expect(soft.filter((p) => hedges.includes(p))).toEqual([]);
    });
  }

  it("charges 'a little bit' and 'ein bisschen' only as softeners", () => {
    expect(countHedges([seg("it is a little bit slow")], "en").total).toBe(0);
    expect(countHedges([seg("das ist ein bisschen langsam")], "de").total).toBe(0);
    expect(countSofteners([seg("it is a little bit slow")], "en").total).toBe(1);
    expect(countFillers([seg("it is a little bit slow")], "en").total).toBe(0);
  });

  it("one sentence with a filler, a hedge and a softener charges each exactly once", () => {
    const text = "um I think I just wanted to say hello";
    expect(countFillers([seg(text)], "en").total).toBe(1);
    expect(countHedges([seg(text)], "en").total).toBe(1);
    expect(countSofteners([seg(text)], "en").total).toBe(1);
  });
});

describe("computeMetrics", () => {
  it("records softeners with a per-minute rate", () => {
    const m = computeMetrics({
      segments: [seg("I just wanted to say sorry it is a little bit late")],
      pauses: [],
      durationSec: 30,
      lang: "en",
    });
    expect(m.softeners).toEqual({ total: 3, perMin: 6, counts: { sorry: 1, "a little bit": 1, just: 1 } });
  });
});
