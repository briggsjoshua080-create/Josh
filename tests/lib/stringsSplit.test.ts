import { readFileSync, existsSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { strings } from "@/lib/strings";
import { appStrings } from "@/lib/strings-app";

/**
 * The copy is split so the first download stays small: strings.ts is what the
 * signed-out pages need; strings-app.ts only arrives with the signed-in chunk.
 * A signed-out page that uses an app key would show the raw key, so: walk the
 * static imports from main.tsx (what loads before any lazy chunk) plus the
 * landing page, and make sure none of those files names an app-only key.
 */
const root = path.resolve(__dirname, "../..");
const src = path.join(root, "src");

function resolveImport(from: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = path.join(src, spec.slice(2));
  else if (spec.startsWith(".")) base = path.resolve(path.dirname(from), spec);
  else return null;
  for (const ext of ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]) {
    const f = base + ext;
    if (existsSync(f) && statSync(f).isFile()) return f;
  }
  return null;
}

function staticGraph(entries: string[]): string[] {
  const seen = new Set<string>();
  const stack = [...entries];
  while (stack.length) {
    const f = stack.pop()!;
    if (seen.has(f) || !/\.tsx?$/.test(f)) continue;
    seen.add(f);
    const code = readFileSync(f, "utf8");
    // Value imports and re-exports only: `import type` and `import()` don't load anything up front.
    for (const m of code.matchAll(/^(?:import|export)\s+(type\s+)?[^;]*?from\s+["']([^"']+)["']/gms)) {
      if (m[1]) continue;
      const r = resolveImport(f, m[2]);
      if (r) stack.push(r);
    }
  }
  return [...seen];
}

describe("string tables split", () => {
  it("has no key in both tables", () => {
    const both = Object.keys(appStrings).filter((k) => k in strings);
    expect(both).toEqual([]);
  });

  it("signed-out pages only use keys from strings.ts", () => {
    const files = staticGraph([path.join(src, "main.tsx"), path.join(src, "screens/Landing.tsx")]).filter(
      (f) => !/strings(-app)?\.ts$/.test(f),
    );
    // Sanity: the walk really reaches the signed-out screens.
    expect(files.some((f) => f.endsWith("AuthScreen.tsx"))).toBe(true);
    expect(files.some((f) => f.endsWith("SignedInApp.tsx"))).toBe(false);
    const misplaced: string[] = [];
    for (const f of files) {
      const code = readFileSync(f, "utf8");
      for (const key of Object.keys(appStrings)) {
        if (new RegExp(`["'\`]${key}["'\`]`).test(code)) misplaced.push(`${path.relative(root, f)}: ${key}`);
      }
    }
    expect(misplaced).toEqual([]);
  });
});
