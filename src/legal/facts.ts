import type { Lang } from "../lib/types.js";
import type { LegalDoc, LegalSection } from "./types.js";
import { OWNER, PRO_PRICES } from "./owner.js";

/**
 * Facts the legal texts use, as `{key}` tokens, in both languages. The owner
 * edits owner.ts; nothing here is invented. A fact that is still unknown is
 * an empty string, and `resolveDoc()` leaves out every sentence that needs
 * it, so a public page never shows a gap or a bracket. `legalReady()` (in
 * owner.ts) keeps Pro switched off until the facts are complete.
 */

const both = (v: string) => ({ de: v, en: v });

/** "5,00 €" in German, "€5.00" in English. */
export function eur(amount: number, lang: Lang): string {
  return lang === "de" ? `${amount.toFixed(2).replace(".", ",")} €` : `€${amount.toFixed(2)}`;
}

export const FACTS = {
  name: both("Joshua Briggs"),
  address: both(OWNER.address.trim()),
  email: both("joshua.briggs@fakundiae.com"),
  /** Name and, once known, the address, for running text. Never empty. */
  provider: both(OWNER.address.trim() ? `Joshua Briggs, ${OWNER.address.trim()}` : "Joshua Briggs"),
  phone: both(OWNER.phone.trim()),
  business: both(OWNER.business.trim()),
  vat: {
    de:
      OWNER.taxMode === "vat" && OWNER.vatId.trim()
        ? `Umsatzsteuer-Identifikationsnummer gemäß § 27a UStG: ${OWNER.vatId.trim()}`
        : OWNER.taxMode === "small"
          ? "Der Anbieter ist Kleinunternehmer im Sinne von § 19 UStG; Umsatzsteuer wird nicht ausgewiesen."
          : "",
    en:
      OWNER.taxMode === "vat" && OWNER.vatId.trim()
        ? `VAT identification number under § 27a UStG: ${OWNER.vatId.trim()}`
        : OWNER.taxMode === "small"
          ? "The Provider is a small business within the meaning of § 19 UStG; no VAT is shown."
          : "",
  },
  /** One sentence for the terms: whether the prices include VAT. */
  vatNote: {
    de:
      OWNER.taxMode === "vat"
        ? "Alle Preise sind Endpreise einschließlich der gesetzlichen Umsatzsteuer."
        : OWNER.taxMode === "small"
          ? "Alle Preise sind Endpreise. Gemäß § 19 UStG wird keine Umsatzsteuer erhoben."
          : "",
    en:
      OWNER.taxMode === "vat"
        ? "All prices are final prices including statutory value added tax."
        : OWNER.taxMode === "small"
          ? "All prices are final prices. In accordance with § 19 UStG, no value added tax is charged."
          : "",
  },
  regionNote: {
    de: OWNER.region.trim() ? ` (Region: ${OWNER.region.trim()})` : "",
    en: OWNER.region.trim() ? ` (region: ${OWNER.region.trim()})` : "",
  },
  minAge: both("16"),
  minAgePaid: both("18"),
  priceMonthly: { de: eur(PRO_PRICES.monthly, "de"), en: eur(PRO_PRICES.monthly, "en") },
  priceYearly: { de: eur(PRO_PRICES.yearly, "de"), en: eur(PRO_PRICES.yearly, "en") },
  trialDays: both(String(PRO_PRICES.trialDays)),
  transfer: {
    de: "Die Übermittlung in die USA erfolgt auf Grundlage des Angemessenheitsbeschlusses der Europäischen Kommission zum EU-US Data Privacy Framework, soweit der Empfänger zertifiziert ist, im Übrigen auf Grundlage von Standardvertragsklauseln (Art. 45, 46 DSGVO).",
    en: "The transfer to the USA is based on the European Commission’s adequacy decision for the EU-US Data Privacy Framework where the recipient is certified, and otherwise on standard contractual clauses (Art. 45, 46 GDPR).",
  },
  processors: {
    de: OWNER.processorsConfirmed ? "Mit diesen Dienstleistern bestehen Auftragsverarbeitungsverträge nach Art. 28 DSGVO." : "",
    en: OWNER.processorsConfirmed ? "Data processing agreements under Art. 28 GDPR are in place with these service providers." : "",
  },
  /** The public address of the cancellation page. */
  cancelUrl: both("https://www.fakundiae.com/kuendigen"),
  withdrawUrl: both("https://www.fakundiae.com/widerrufen"),
  termsUrl: both("https://www.fakundiae.com/agb"),
} as const;

export type FactKey = keyof typeof FACTS;

/** The date the texts were last revised, shown on every page. */
export const LEGAL_UPDATED = "2026-12-25";

/** "19. Dezember 2026" / "19 December 2026". */
export function formatUpdated(lang: Lang): string {
  return new Date(`${LEGAL_UPDATED}T12:00:00Z`).toLocaleDateString(lang === "de" ? "de-DE" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

const TOKEN = /\{(\w+)(\?)?\}/g;

/** True when a text uses a required `{key}` whose fact is still empty. */
function missesFact(text: string, lang: Lang, facts: Record<string, Record<Lang, string>>): boolean {
  for (const [, key, optional] of text.matchAll(TOKEN)) {
    if (!optional && key in facts && facts[key][lang] === "") return true;
  }
  return false;
}

/** Replaces `{key}` tokens with the facts of one language (an optional `{key?}` may be empty). */
export function fillFacts(text: string, lang: Lang, facts: Record<string, Record<Lang, string>> = FACTS): string {
  return text.replace(TOKEN, (whole, key: string) => (key in facts ? facts[key][lang] : whole)).replace(/ {2,}/g, " ").replace(/ ([.,])/g, "$1").trim();
}

/**
 * The text a visitor sees: every sentence that needs a fact still unknown is
 * left out, and a section left empty goes with it. Nothing is ever shown as a gap.
 */
export function resolveDoc(doc: LegalDoc, lang: Lang, facts: Record<string, Record<Lang, string>> = FACTS): LegalDoc {
  const keep = (s: string) => !missesFact(s, lang, facts);
  const sections: LegalSection[] = [];
  for (const s of doc.sections) {
    const paragraphs = s.paragraphs?.filter(keep).map((p) => fillFacts(p, lang, facts));
    const items = s.items?.filter(keep).map((p) => fillFacts(p, lang, facts));
    if ((paragraphs?.length ?? 0) + (items?.length ?? 0) === 0) continue;
    sections.push({ heading: fillFacts(s.heading, lang, facts), paragraphs, items });
  }
  return { title: doc.title, sections };
}
