import type { Lang } from "@/lib/types";

/**
 * The facts only the owner can supply. Every one is still a visible
 * placeholder: fill them in HERE and all four legal pages update in both
 * languages. Nothing is invented; an unanswered fact stays in square brackets
 * so it can never be published by accident without being seen.
 *
 * `openPlaceholders()` (and tests/legal/legal.test.ts) list what is still open.
 */
export const FACTS = {
  name: { de: "[HIER NAMEN EINTRAGEN]", en: "[ENTER FULL NAME HERE]" },
  address: { de: "[HIER ANSCHRIFT EINTRAGEN: Straße, PLZ, Ort]", en: "[ENTER ADDRESS HERE: street, postcode, city]" },
  email: { de: "[HIER E-MAIL-ADRESSE EINTRAGEN]", en: "[ENTER EMAIL ADDRESS HERE]" },
  phone: { de: "[HIER TELEFONNUMMER EINTRAGEN ODER ZEILE STREICHEN]", en: "[ENTER PHONE NUMBER HERE OR DELETE THIS LINE]" },
  business: {
    de: "[HIER GEWERBE-ANGABEN EINTRAGEN, z. B. Einzelunternehmen und Wirtschafts-ID, oder ZEILE STREICHEN]",
    en: "[ENTER BUSINESS DETAILS HERE, e.g. sole trader and business ID, or DELETE THIS LINE]",
  },
  vat: {
    de: "[HIER UMSATZSTEUER-ID EINTRAGEN ODER ABSATZ STREICHEN (Kleinunternehmer: Hinweis nach § 19 UStG)]",
    en: "[ENTER VAT ID HERE OR DELETE THIS PARAGRAPH (small business: note under § 19 UStG)]",
  },
  region: { de: "[HIER UPSTASH-REGION EINTRAGEN]", en: "[ENTER UPSTASH REGION HERE]" },
  minAge: { de: "[HIER MINDESTALTER EINTRAGEN]", en: "[ENTER MINIMUM AGE HERE]" },
  transfer: {
    de: "[HIER ÜBERMITTLUNGSGRUNDLAGE PRÜFEN: Angemessenheitsbeschluss / Standardvertragsklauseln]",
    en: "[CHECK TRANSFER BASIS HERE: adequacy decision / standard contractual clauses]",
  },
  processors: {
    de: "[HIER PRÜFEN: Auftragsverarbeitungsverträge mit allen vier Anbietern abgeschlossen?]",
    en: "[CHECK HERE: data processing agreements signed with all four providers?]",
  },
  anthropicKeep: {
    de: "[HIER PRÜFEN: Aufbewahrung und Nutzung der Daten bei Anthropic laut deren Vertrag]",
    en: "[CHECK HERE: how long Anthropic keeps and how it uses the data under its contract]",
  },
} as const;

export type FactKey = keyof typeof FACTS;

/** The date the texts were last revised, shown on every page. */
export const LEGAL_UPDATED = "2026-12-14";

/** "14. Dezember 2026" / "14 December 2026". */
export function formatUpdated(lang: Lang): string {
  return new Date(`${LEGAL_UPDATED}T12:00:00Z`).toLocaleDateString(lang === "de" ? "de-DE" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Marks a placeholder, in either language. */
export const PLACEHOLDER_PATTERN = /\[(?:HIER|ENTER|CHECK)[^\]]*\]/g;

/** Replaces `{key}` tokens with the facts of one language. */
export function fillFacts(text: string, lang: Lang): string {
  return text.replace(/\{(\w+)\}/g, (whole, key: string) =>
    key in FACTS ? FACTS[key as FactKey][lang] : whole,
  );
}

/** Every placeholder still open, in one language (what is left to fill in). */
export function openPlaceholders(lang: Lang = "de"): string[] {
  return Object.values(FACTS)
    .map((f) => f[lang])
    .filter((v) => new RegExp(PLACEHOLDER_PATTERN.source).test(v));
}
