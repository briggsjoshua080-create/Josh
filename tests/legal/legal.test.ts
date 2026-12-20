import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { LEGAL_PAGES, LEGAL_PATHS, LEGAL_PROVIDERS } from "@/legal/pages";
import { FACTS, fillFacts, resolveDoc } from "@/legal/facts";
import { PRO_PRICES, legalReady, OWNER } from "@/legal/owner";
import { buildTerms } from "@/legal/terms";
import { buildPrivacy } from "@/legal/privacy";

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
        for (const [, key] of text.matchAll(/\{(\w+)\??\}/g)) {
          expect(key in FACTS, `${id} ${lang}: {${key}} has no fact`).toBe(true);
        }
        expect(fillFacts(text, lang)).not.toMatch(/\{\w+\??\}/);
      }
    }
  });

  it("serves each page on its own address", () => {
    expect(Object.values(LEGAL_PATHS).sort()).toEqual(["/agb", "/cookies", "/datenschutz", "/impressum"]);
  });

  it("never shows a gap, bracket or leftover token, whatever the owner has filled in", () => {
    for (const [id, page] of Object.entries(LEGAL_PAGES)) {
      for (const lang of ["de", "en"] as const) {
        const doc = resolveDoc(page[lang], lang);
        const text = [doc.title, ...doc.sections.flatMap((s) => [s.heading, ...(s.paragraphs ?? []), ...(s.items ?? [])])].join("\n");
        expect(text, `${id} ${lang}`).not.toMatch(/\[[^\]]*\]|\{\w+\??\}|HIER|ENTER|TODO/);
        expect(text, `${id} ${lang}`).not.toMatch(/ {2}|\s[.,]/);
      }
    }
  });

  it("leaves out only what depends on an unknown fact, and keeps the rest", () => {
    const empty = { ...FACTS, address: { de: "", en: "" }, phone: { de: "", en: "" }, business: { de: "", en: "" }, vat: { de: "", en: "" } };
    const doc = resolveDoc(LEGAL_PAGES.imprint.de, "de", empty);
    const text = doc.sections.flatMap((s) => s.paragraphs ?? []).join("\n");
    expect(text).toContain("Joshua Briggs");
    expect(text).not.toContain("Telefon");
    expect(doc.sections.map((s) => s.heading)).not.toContain("Umsatzsteuer");
  });

  it("keeps Pro unlaunchable until every fact is supplied", () => {
    expect(legalReady({ ...OWNER, address: "", business: "x", taxMode: "small", processorsConfirmed: true })).toBe(false);
    expect(legalReady({ ...OWNER, address: "a", business: "x", taxMode: "vat", vatId: "", processorsConfirmed: true })).toBe(false);
    expect(legalReady({ ...OWNER, address: "a", business: "x", taxMode: "small", processorsConfirmed: true })).toBe(true);
  });
});

describe("legal pages: the subscription terms are ready before payment is built", () => {
  const flat = (doc: { sections: { heading: string; paragraphs?: string[]; items?: string[] }[] }) =>
    doc.sections.flatMap((s) => [s.heading, ...(s.paragraphs ?? []), ...(s.items ?? [])]).join("\n");
  const facts = { ...FACTS, provider: { de: "Joshua Briggs, Musterstr. 1, 12345 Musterstadt", en: "Joshua Briggs, Musterstr. 1, 12345 Musterstadt" }, address: { de: "Musterstr. 1, 12345 Musterstadt", en: "Musterstr. 1, 12345 Musterstadt" }, vatNote: { de: "Endpreise.", en: "Final prices." } };

  it("states the prices and the trial from the one price constant", () => {
    const de = flat(resolveDoc(buildTerms(true).de, "de", facts));
    const en = flat(resolveDoc(buildTerms(true).en, "en", facts));
    expect(de).toContain(`${PRO_PRICES.monthly},00 €`);
    expect(de).toContain(`${PRO_PRICES.yearly},00 €`);
    expect(de).toContain(`${PRO_PRICES.trialDays} Tage`);
    expect(en).toContain(`€${PRO_PRICES.monthly}.00`);
    expect(en).toContain(`€${PRO_PRICES.yearly}.00`);
    expect(en).toContain(`${PRO_PRICES.trialDays} days`);
  });

  it("covers the legally required subscription points in both languages", () => {
    const de = flat(resolveDoc(buildTerms(true).de, "de", facts));
    for (const must of ["Widerruf", "Muster-Widerrufsformular", "Verträge hier kündigen", "Vertragsschluss", "verlängert sich", "Testphase", "§§ 327 ff. BGB", "Musterstr. 1"]) {
      expect(de, must).toContain(must);
    }
    const en = flat(resolveDoc(buildTerms(true).en, "en", facts));
    for (const must of ["withdraw", "model withdrawal form", "renews", "trial", "§§ 327 et seq. BGB", "Musterstr. 1"]) {
      expect(en.toLowerCase(), must).toContain(must.toLowerCase());
    }
  });

  it("names Stripe in the privacy notice and states how its data is handled", () => {
    const de = flat(resolveDoc(buildPrivacy(true).de, "de", facts));
    expect(de).toContain("Stripe Payments Europe");
    expect(de).toContain("mit der Löschung des Kontos gelöscht");
    expect(flat(resolveDoc(buildPrivacy(false).de, "de", facts))).not.toContain("Stripe");
  });

  it("keeps a free-only wording available", () => {
    expect(flat(resolveDoc(buildTerms(false).de, "de", facts))).not.toContain("Widerruf");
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
