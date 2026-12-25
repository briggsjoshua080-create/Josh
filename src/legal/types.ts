import type { Lang } from "../lib/types.js";

export interface LegalSection {
  heading: string;
  paragraphs?: string[];
  /** A short list under the paragraphs (browser storage, providers, rights). */
  items?: string[];
}

export interface LegalDoc {
  title: string;
  sections: LegalSection[];
}

export type LegalPageId = "imprint" | "privacy" | "cookies" | "terms";

/** One document per language. `{key}` tokens are filled from facts.ts. */
export type LegalPage = Record<Lang, LegalDoc>;
