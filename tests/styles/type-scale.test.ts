import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

/** The app has four text sizes (src/styles/theme.css). Tailwind produces no CSS
 *  for a removed size, so a stray `text-sm` would silently render at the parent's size. */
const src = resolve(import.meta.dirname, "../../src");
const files = readdirSync(src, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".tsx"));

describe("type scale", () => {
  it("uses only xs, base, xl and 3xl", () => {
    const bad = files.filter((f) => /\btext-(sm|lg|2xl|4xl|5xl|6xl)\b/.test(readFileSync(join(src, f), "utf8")));
    expect(bad).toEqual([]);
  });
});
