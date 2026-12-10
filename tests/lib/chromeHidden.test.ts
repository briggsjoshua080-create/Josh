import { describe, it, expect } from "vitest";
import { nextChrome, type ChromeState } from "@/lib/useChromeHidden";

const start: ChromeState = { hidden: false, run: 0 };
const MAX = 2000;

describe("nextChrome (hide on scroll down, show on scroll up)", () => {
  it("stays visible near the top however far you scroll", () => {
    expect(nextChrome(start, 40, 50, MAX).hidden).toBe(false);
  });

  it("hides once you scroll down past the threshold", () => {
    let s = nextChrome(start, 8, 300, MAX);
    expect(s.hidden).toBe(false); // jitter below the step
    s = nextChrome(s, 8, 308, MAX);
    expect(s.hidden).toBe(true);
  });

  it("comes back on a small scroll up, and a direction change restarts the count", () => {
    const hidden: ChromeState = { hidden: true, run: 200 };
    let s = nextChrome(hidden, -6, 500, MAX);
    expect(s.hidden).toBe(true);
    s = nextChrome(s, -8, 494, MAX);
    expect(s.hidden).toBe(false);
  });

  it("always shows near the end of the page", () => {
    expect(nextChrome({ hidden: true, run: 100 }, 10, MAX - 20, MAX).hidden).toBe(false);
  });
});
