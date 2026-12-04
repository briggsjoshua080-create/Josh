import { describe, expect, it } from "vitest";
import { friendlyDate, historyTitle } from "@/lib/historyLabel";

describe("historyTitle", () => {
  it("drops a short category label before an em dash", () => {
    expect(historyTitle("Impromptu — What's the most useless invention?")).toBe("What's the most useless invention?");
    expect(historyTitle("Stegreif — Was war das beste Essen?")).toBe("Was war das beste Essen?");
  });
  it("leaves titles without such a label alone", () => {
    expect(historyTitle("The 30-second elevator pitch")).toBe("The 30-second elevator pitch");
  });
});

describe("friendlyDate", () => {
  const words = { today: "Today", yesterday: "Yesterday" };
  const now = new Date(2026, 11, 4, 15, 0);
  it("says today and yesterday", () => {
    expect(friendlyDate("2026-12-04", "en", words, now)).toBe("Today");
    expect(friendlyDate("2026-12-03", "en", words, now)).toBe("Yesterday");
  });
  it("formats older dates readably, with the year only when it differs", () => {
    expect(friendlyDate("2026-12-01", "en", words, now)).toBe("Tue 1 Dec");
    expect(friendlyDate("2025-12-01", "en", words, now)).toContain("2025");
  });
});
