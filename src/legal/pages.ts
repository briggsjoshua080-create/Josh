import { imprint } from "./imprint";
import { privacy } from "./privacy";
import { cookies } from "./cookies";
import { terms } from "./terms";
import type { LegalPage, LegalPageId } from "./types";

export const LEGAL_PAGES: Record<LegalPageId, LegalPage> = { imprint, privacy, cookies, terms };

/**
 * The public address of each page (same on the website and, under /app, in the
 * app). The English-only slugs of the old placeholders redirect here.
 */
export const LEGAL_PATHS: Record<LegalPageId, string> = {
  imprint: "/impressum",
  privacy: "/datenschutz",
  cookies: "/cookies",
  terms: "/agb",
};

/** The cancel button required by § 312k BGB; the AGB name this address. */
export const CANCEL_PATH = "/kuendigen";

/** The withdrawal button (Art. 11a of Directive 2011/83, § 356a BGB); the AGB name this address. */
export const WITHDRAW_PATH = "/widerrufen";

/** Old placeholder addresses that still resolve, so existing links keep working. */
export const LEGACY_PATHS: Record<string, string> = {
  "/terms": LEGAL_PATHS.terms,
  "/privacy": LEGAL_PATHS.privacy,
  "/imprint": LEGAL_PATHS.imprint,
};

/**
 * The providers the pages name. tests/legal/legal.test.ts fails when the code
 * reaches a provider that is not on this list.
 */
export const LEGAL_PROVIDERS = ["Vercel", "Upstash", "Resend", "Anthropic", "Stripe"] as const;
