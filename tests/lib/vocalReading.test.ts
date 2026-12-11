import { describe, expect, it } from "vitest";
import { pauseReading, pitchReading, runReading } from "../../src/lib/vocalReading";

const pauses = (over: Partial<{ count: number; medianMs: number | null; over2s: number }> = {}) => ({
  count: 10,
  perMin: 8,
  medianMs: 800,
  over2s: 0,
  atBoundaryShare: null,
  ...over,
});

describe("vocal readings", () => {
  it("reads pitch spread", () => {
    expect(pitchReading(0.9)).toBe("flat");
    expect(pitchReading(1.9)).toBe("calm");
    expect(pitchReading(3)).toBe("lively");
    expect(pitchReading(6)).toBe("wild");
  });

  it("reads pauses", () => {
    expect(pauseReading(pauses({ count: 0, medianMs: null }))).toBe("none");
    expect(pauseReading(pauses({ medianMs: 300 }))).toBe("short");
    expect(pauseReading(pauses({ medianMs: 2000 }))).toBe("long");
    expect(pauseReading(pauses({ over2s: 2 }))).toBe("someLong");
    expect(pauseReading(pauses())).toBe("good");
  });

  it("reads the longest unbroken run", () => {
    expect(runReading(4)).toBe("choppy");
    expect(runReading(16)).toBe("steady");
    expect(runReading(40)).toBe("long");
  });
});
