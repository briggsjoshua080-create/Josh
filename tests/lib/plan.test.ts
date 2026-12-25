import { describe, it, expect } from "vitest";
import { hasPro } from "@/lib/plan";

describe("the launch switch", () => {
  it("opens everything when Pro is switched off, whatever the plan says", () => {
    expect(hasPro(null, false)).toBe(true);
    expect(hasPro({ pro: false }, false)).toBe(true);
  });

  it("opens the paid parts only for Pro when Pro is switched on", () => {
    expect(hasPro(null, true)).toBe(false);
    expect(hasPro({ pro: false }, true)).toBe(false);
    expect(hasPro({ pro: true }, true)).toBe(true);
  });

  it("is off in a build made without VITE_PRO_ENABLED, such as production today", () => {
    expect(hasPro(null)).toBe(import.meta.env.VITE_PRO_ENABLED === "true" ? false : true);
  });
});
