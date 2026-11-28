import { describe, expect, it } from "vitest";
import { scoreBand, scoreColorVar } from "@/lib/scoreColor";

describe("scoreBand", () => {
  it("maps the coach rubric's boundaries: <50 / 50–69 / 70–84 / 85+", () => {
    expect(scoreBand(0)).toBe("weak");
    expect(scoreBand(49)).toBe("weak");
    expect(scoreBand(50)).toBe("fair");
    expect(scoreBand(69)).toBe("fair");
    expect(scoreBand(70)).toBe("good");
    expect(scoreBand(84)).toBe("good");
    expect(scoreBand(85)).toBe("excellent");
    expect(scoreBand(100)).toBe("excellent");
  });
});

describe("scoreColorVar", () => {
  it("returns the matching CSS variable reference", () => {
    expect(scoreColorVar(95)).toBe("var(--score-excellent)");
    expect(scoreColorVar(80)).toBe("var(--score-good)");
    expect(scoreColorVar(65)).toBe("var(--score-fair)");
    expect(scoreColorVar(20)).toBe("var(--score-weak)");
  });
});
