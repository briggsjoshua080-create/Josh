/**
 * The facts only the owner can supply.
 *
 * This file imports nothing, so the server (server/billing.ts) can read it
 * too. An empty value is never shown as a gap on a page: the sentence that
 * needs it is left out, and `legalReady()` stays false. Fill the values in,
 * one by one, following docs/BILLING_LAUNCH.md. The payment feature must check
 * `legalReady()` before it is switched on.
 */
export const OWNER = {
  /** Full postal address, one line: "Straße Nr., PLZ Ort". */
  address: "Siedlergarten 39, 21379 Scharnebeck",
  /** Optional telephone number for the Impressum. Leave empty if none is offered. */
  phone: "",
  /** Legal form as registered with the trade office, e.g. "Einzelunternehmen". */
  business: "Einzelunternehmen",
  /** "small" = Kleinunternehmer under § 19 UStG (no VAT); "vat" = charges VAT. */
  taxMode: "small" as "" | "small" | "vat",
  /** The VAT ID (USt-IdNr.), needed when taxMode is "vat". */
  vatId: "",
  /** The Upstash database region, e.g. "eu-central-1 (Frankfurt)". Optional. */
  region: "",
  /** True once data processing agreements are accepted with all providers. */
  processorsConfirmed: false,
};

/** Every fact the pages need before anything is sold. */
export function legalReady(o: typeof OWNER = OWNER): boolean {
  if (!o.address.trim() || !o.business.trim() || !o.taxMode || !o.processorsConfirmed) return false;
  if (o.taxMode === "vat" && !o.vatId.trim()) return false;
  return true;
}

/** The prices the terms, the landing page and Stripe must all agree on (EUR). */
export const PRO_PRICES = { monthly: 5, yearly: 50, trialDays: 2 } as const;
