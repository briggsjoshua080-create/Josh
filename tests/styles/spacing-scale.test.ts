import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { space } from "@/lib/spacing";

/**
 * The app may only use the spacing scale in src/styles/spacing.css
 * (4 · 8 · 12 · 16 · 24 · 32 · 48 · 64). Tailwind's number scale is switched
 * off there, so `p-5` would silently render no padding at all — this test
 * catches it at build time instead, with the file and the class to fix.
 */
const SRC = resolve(import.meta.dirname, "../../src");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

const SPACING =
  "p|px|py|pt|pb|pl|pr|ps|pe|m|mx|my|mt|mb|ml|mr|ms|me|gap|gap-x|gap-y|space-x|space-y|" +
  "inset|inset-x|inset-y|top|bottom|left|right|scroll-mt|translate-x|translate-y";
const SIZING = "h|w|size|min-h|min-w|max-h|max-w";

// A numeric or arbitrary value after a spacing/sizing prefix, e.g. mt-5, gap-2.5, p-[13px].
const NUMERIC = new RegExp(`(?<![\\w\\[/.-])-?(?:${SPACING}|${SIZING})-(\\d+(?:\\.\\d+)?)(?![\\w./%-])`, "g");
const ARBITRARY_SPACING = new RegExp(`(?<![\\w\\[/.-])-?(?:${SPACING})-\\[[^\\]]+\\]`, "g");
const ARBITRARY_SIZE_PX = new RegExp(`(?<![\\w\\[/.-])(?:${SIZING})-\\[(\\d+)px\\]`, "g");

function offenders(): string[] {
  const found: string[] = [];
  for (const file of files(SRC)) {
    const lines = readFileSync(file, "utf8").split("\n");
    lines.forEach((line, i) => {
      // SVG path data (`d: "M198 150 m-13 0 …"`) is not a class list.
      if (/\bd:\s*"/.test(line)) return;
      const where = `${file.slice(SRC.length + 1)}:${i + 1}`;
      for (const m of line.matchAll(NUMERIC)) if (m[1] !== "0") found.push(`${where} ${m[0]}`);
      for (const m of line.matchAll(ARBITRARY_SPACING)) found.push(`${where} ${m[0]}`);
      for (const m of line.matchAll(ARBITRARY_SIZE_PX)) {
        const px = Number(m[1]);
        // Strokes (≤3px) are lines, not layout; everything else snaps to 8.
        if (px > 3 && px % 8 !== 0) found.push(`${where} ${m[0]}`);
      }
    });
  }
  return found;
}

describe("spacing scale", () => {
  it("uses only named spacing tokens, never Tailwind numbers or ad-hoc values", () => {
    expect(offenders()).toEqual([]);
  });

  it("keeps src/lib/spacing.ts identical to spacing.css", () => {
    const css = readFileSync(resolve(SRC, "styles/spacing.css"), "utf8");
    for (const [name, px] of Object.entries(space)) {
      expect(css).toMatch(new RegExp(`--spacing-${name}:\\s*${px}px;`));
    }
  });

  it("puts every scale step on the 4px grid", () => {
    for (const px of Object.values(space)) expect(px % 4).toBe(0);
  });
});
