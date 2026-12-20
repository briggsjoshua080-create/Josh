import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { LEGAL_PAGES, LEGAL_PATHS, LEGAL_PROVIDERS } from "@/legal/pages";
import { FACTS, fillFacts, openPlaceholders } from "@/legal/facts";

/**
 * Pins the legal pages to the code (legal-pages rule 4). If the code starts to
 * reach a provider, store a new key in the browser or add a tracking library,
 * these fail until the pages are updated in the same change.
 */

const ROOT = path.resolve(import.meta.dirname, "../..");

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full));
    else if (/\.(ts|tsx)$/.test(name)) out.push(full);
  }
  return out;
}

const CODE = ["src", "server", "api"].flatMap((d) => sourceFiles(path.join(ROOT, d)));
const read = (f: string) => readFileSync(f, "utf8");

describe("legal pages: structure", () => {
  it("has all four pages in both languages with the same sections", () => {
    for (const [id, page] of Object.entries(LEGAL_PAGES)) {
      expect(page.de.sections.length, id).toBeGreaterThan(0);
      expect(page.de.sections.length, `${id}: de and en differ in section count`).toBe(page.en.sections.length);
      for (const lang of ["de", "en"] as const) {
        expect(page[lang].title, `${id} ${lang}`).not.toBe("");
        for (const s of page[lang].sections) {
          expect((s.paragraphs?.length ?? 0) + (s.items?.length ?? 0), `${id} ${lang} ${s.heading}`).toBeGreaterThan(0);
        }
      }
    }
  });

  it("only uses {tokens} that exist in facts.ts", () => {
    for (const [id, page] of Object.entries(LEGAL_PAGES)) {
      for (const lang of ["de", "en"] as const) {
        const text = page[lang].sections.flatMap((s) => [...(s.paragraphs ?? []), ...(s.items ?? [])]).join("\n");
        for (const [, key] of text.matchAll(/\{(\w+)\}/g)) {
          expect(key in FACTS, `${id} ${lang}: {${key}} has no fact`).toBe(true);
        }
        expect(fillFacts(text, lang)).not.toMatch(/\{\w+\}/);
      }
    }
  });

  it("serves each page on its own address", () => {
    expect(Object.values(LEGAL_PATHS).sort()).toEqual(["/agb", "/cookies", "/datenschutz", "/impressum"]);
  });

  it("lists what the owner still has to fill in (informational)", () => {
    // Not an assertion on the count: it shrinks as facts.ts is completed.
    expect(openPlaceholders("de").length).toBe(openPlaceholders("en").length);
  });
});

describe("legal pages: held to the code", () => {
  it("reaches no host the pages do not name", () => {
    const allowed = new Set(["fakundiae.com", "www.fakundiae.com", "resend.com", "api.resend.com"]);
    const found = new Set<string>();
    for (const file of CODE) {
      for (const [, host] of read(file).matchAll(/https?:\/\/([a-z0-9.-]+)/gi)) {
        if (/^(www\.)?w3\.org$/.test(host)) continue;
        found.add(host.toLowerCase());
      }
    }
    const unknown = [...found].filter((h) => !allowed.has(h));
    expect(unknown, "new host reached: name its provider in the privacy notice, then allow it here").toEqual([]);
  });

  it("names every provider SDK in package.json", () => {
    const deps = Object.keys(JSON.parse(read(path.join(ROOT, "package.json"))).dependencies);
    expect(deps).toContain("@anthropic-ai/sdk");
    expect(deps).toContain("@upstash/redis");
    const privacy = LEGAL_PAGES.privacy.de.sections.flatMap((s) => s.paragraphs ?? []).join(" ");
    for (const provider of LEGAL_PROVIDERS) expect(privacy, provider).toContain(provider);
  });

  // Stripe is allowed: it is named in the privacy notice (LEGAL_PROVIDERS), the cookies page and the terms.
  it("ships no tracking or other payment library", () => {
    const pkg = JSON.parse(read(path.join(ROOT, "package.json")));
    const all = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    const banned = /posthog|sentry|segment|mixpanel|amplitude|plausible|gtag|google-analytics|clarity|hotjar|@vercel\/analytics|@vercel\/speed-insights|paypal|firebase|facebook|fbq/i;
    expect(all.filter((d) => banned.test(d)), "new tracking/payment library: update privacy notice, cookies page and terms").toEqual([]);
  });

  it("keeps the content security policy free of third-party origins", () => {
    const vercel = JSON.parse(read(path.join(ROOT, "vercel.json")));
    const csp = vercel.headers[0].headers.find((h: { key: string }) => h.key === "Content-Security-Policy").value as string;
    expect(csp).not.toMatch(/https?:\/\//);
  });

  it("lists every browser-storage key on the cookies page", () => {
    const keys = new Set<string>();
    for (const file of CODE) {
      for (const [, key] of read(file).matchAll(/"((?:fakundiae|orato)\.[A-Za-z0-9.]+)"/g)) keys.add(key);
    }
    expect(keys.size).toBeGreaterThan(0);
    for (const lang of ["de", "en"] as const) {
      const page = LEGAL_PAGES.cookies[lang].sections.flatMap((s) => [...(s.paragraphs ?? []), ...(s.items ?? [])]).join("\n");
      for (const key of keys) expect(page, `${lang}: ${key} is stored but not disclosed`).toContain(key);
    }
  });

  it("sets no cookies", () => {
    for (const file of CODE) {
      const src = read(file);
      expect(src, file).not.toMatch(/document\.cookie\s*=/);
      expect(src, file).not.toMatch(/set-cookie/i);
    }
  });
});
