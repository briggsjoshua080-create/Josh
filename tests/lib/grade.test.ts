import { describe, expect, it } from "vitest";
import { GRADE_BANDS, letterGrade } from "@/lib/grade";
import { scoreBand, type ScoreBand } from "@/lib/scoreColor";

describe("GRADE_BANDS", () => {
  it("covers 0–100 with no gaps or overlaps", () => {
    const sorted = [...GRADE_BANDS].sort((a, b) => a.min - b.min);
    expect(sorted[0].min).toBe(0);
    expect(sorted[sorted.length - 1].max).toBe(100);
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i].min).toBe(sorted[i - 1].max + 1);
    }
  });
});

describe("letterGrade", () => {
  it("maps every band boundary to its letter", () => {
    const cases: Array<[number, string]> = [
      [0, "F"],
      [29, "F"],
      [30, "D-"],
      [39, "D-"],
      [40, "D"],
      [44, "D"],
      [45, "D+"],
      [49, "D+"],
      [50, "C-"],
      [56, "C-"],
      [57, "C"],
      [63, "C"],
      [64, "C+"],
      [69, "C+"],
      [70, "B-"],
      [74, "B-"],
      [75, "B"],
      [79, "B"],
      [80, "B+"],
      [84, "B+"],
      [85, "A-"],
      [89, "A-"],
      [90, "A"],
      [94, "A"],
      [95, "A+"],
      [100, "A+"],
    ];
    for (const [score, letter] of cases) {
      expect(letterGrade(score), `score ${score}`).toBe(letter);
    }
  });

  it("clamps out-of-range scores", () => {
    expect(letterGrade(-10)).toBe("F");
    expect(letterGrade(140)).toBe("A+");
  });

  it("rounds fractional scores before banding", () => {
    expect(letterGrade(29.4)).toBe("F");
    expect(letterGrade(29.5)).toBe("D-");
    expect(letterGrade(94.4)).toBe("A");
    expect(letterGrade(94.5)).toBe("A+");
  });
});

/**
 * The coach is told: below 50 needs fundamental work, 50–69 developing,
 * 70–84 solid, 85–94 compelling, 95+ exceptional (server/coach.ts). The grade
 * the speaker sees must not contradict the word the rubric uses — "solid" used
 * to show as a C — and the grade colour must not fork from the letter.
 */
describe("letters agree with the coach's rubric and the score colour", () => {
  const family: Record<string, ScoreBand> = { F: "weak", D: "weak", C: "fair", B: "good", A: "excellent" };

  it("puts every score in the letter family its rubric tier implies", () => {
    for (let score = 0; score <= 100; score++) {
      const letter = letterGrade(score);
      expect(family[letter[0]], `score ${score} graded ${letter}`).toBe(scoreBand(score));
    }
  });

  it("lines the tiers up on the rubric's edges", () => {
    expect(letterGrade(49)[0]).toBe("D");
    expect(letterGrade(50)[0]).toBe("C");
    expect(letterGrade(69)[0]).toBe("C");
    expect(letterGrade(70)[0]).toBe("B");
    expect(letterGrade(84)[0]).toBe("B");
    expect(letterGrade(85)[0]).toBe("A");
    expect(letterGrade(94)).not.toBe("A+");
    expect(letterGrade(95)).toBe("A+");
  });
});
