/**
 * Who has Fakundiae Pro. The record is written only by the Stripe webhook
 * (server/billing.ts); nothing the browser sends can change it.
 *
 *   fk:sub:{email}      → Entitlement   (the person's subscription, as Stripe last told us)
 *   fk:cust:{customer}  → email         (so a Stripe event can find the account)
 */

export type Plan = "monthly" | "yearly";

export interface Entitlement {
  customerId: string;
  subscriptionId?: string;
  /** Stripe's subscription status, copied as is ("trialing", "active", "past_due", "canceled", ...). */
  status: string;
  plan?: Plan;
  /** Unix seconds, as Stripe sends them. */
  trialEnd?: number | null;
  periodEnd?: number | null;
  cancelAtPeriodEnd?: boolean;
  /** True once this person has had a free trial, so a second one is not offered. */
  hadTrial?: boolean;
  /** `created` of the newest Stripe event applied; an older event arriving late is ignored. */
  eventAt: number;
}

/**
 * past_due keeps access while Stripe retries the card (a few days): a
 * declined card is rarely a reason to lock someone out mid-lesson.
 */
const PRO_STATUSES = new Set(["trialing", "active", "past_due"]);

export const isPro = (e: Entitlement | null | undefined): boolean => !!e && PRO_STATUSES.has(e.status);

export const subKey = (email: string) => `fk:sub:${email}`;
export const custKey = (customerId: string) => `fk:cust:${customerId}`;
