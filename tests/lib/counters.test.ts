import { describe, it, expect } from "vitest";
import { countFillers, countHedges, countRepetitions } from "@/lib/metrics";
import type { SpeechSegment } from "@/lib/types";

const seg = (text: string, t = 0): SpeechSegment => ({ text, t });
const fillers = (text: string, lang: "en" | "de" = "en") => countFillers([seg(text)], lang);

describe("filler words that are only fillers in some positions", () => {
  it("does not count 'actually' used as an ordinary adverb", () => {
    expect(fillers("the numbers actually doubled last year").total).toBe(0);
    expect(fillers("I actually enjoyed it").total).toBe(0);
  });

  it("does count 'actually' that opens a thought", () => {
    expect(fillers("actually I think we should go").counts.actually).toBe(1);
    expect(fillers("it was fine but actually it was slow").counts.actually).toBe(1);
  });

  it("does not count 'and so' or 'and well' as a filler: they are ordinary conjunction + adverb", () => {
    expect(fillers("prices rose and so demand fell").total).toBe(0);
    expect(fillers("we trained hard and well").total).toBe(0);
  });

  it("does not count 'well' in 'so well', which used to be read as a fresh clause", () => {
    expect(fillers("we did it so well").total).toBe(0);
  });

  it("still counts a discourse marker that opens the talk or follows a real clause break", () => {
    expect(fillers("so today I want to talk about pricing").counts.so).toBe(1);
    expect(fillers("it was slow because well nobody planned it").counts.well).toBe(1);
  });

  it("applies the same rule in German", () => {
    expect(fillers("und so weiter ging das nicht", "de").counts["und so weiter"]).toBe(1);
    expect(fillers("wir arbeiten gut und also schnell", "de").counts.also ?? 0).toBe(0);
    expect(fillers("also ich denke wir gehen", "de").counts.also).toBe(1);
  });
});

describe("repetitions: what is a stutter and what is rhetoric or grammar", () => {
  it("counts the pronoun stutter 'I I think'", () => {
    expect(countRepetitions("I I think we should go").count).toBe(1);
  });

  it("still ignores other single letters, which are recognition artifacts", () => {
    expect(countRepetitions("a a plan").count).toBe(0);
  });

  it("does not punish deliberate repetition of a content word", () => {
    expect(countRepetitions("we will never never never give up").count).toBe(0);
    expect(countRepetitions("it was very very good").count).toBe(0);
  });

  it("still counts a repeated function word", () => {
    expect(countRepetitions("we need the the budget").count).toBe(1);
    expect(countRepetitions("and and then we left").count).toBe(1);
  });

  it("does not punish grammatical doubles in German ('die, die', 'das, das')", () => {
    expect(countRepetitions("das sind die die ich meine", "de").count).toBe(0);
    expect(countRepetitions("ich glaube dass das das beste ist", "de").count).toBe(0);
  });

  it("still counts a German stutter on other function words", () => {
    expect(countRepetitions("ich ich möchte heute sprechen", "de").count).toBe(1);
  });
});

describe("hedges are counted over the whole transcript, like fillers", () => {
  it("counts a hedge phrase the recognizer split across two segments", () => {
    // Chrome and iOS chunk differently; the same speech must score the same.
    const split = countHedges([seg("and I"), seg("think it works")], "en").total;
    const whole = countHedges([seg("and I think it works")], "en").total;
    expect(whole).toBe(1);
    expect(split).toBe(whole);
  });

  it("counts repeated hedges separately and a longer phrase split mid-way", () => {
    expect(countHedges([seg("maybe"), seg("maybe")], "en").total).toBe(2);
    expect(countHedges([seg("it was a little"), seg("bit late")], "en").total).toBe(1);
  });
});
