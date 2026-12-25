import Stripe from "stripe";
import { getRedis } from "./redis.js";
import { authenticate, type Env, type Out, type Store } from "./account.js";
import { appUrl, resendMailer, type Lang, type Mailer } from "./mail.js";
import { cancellationMessage, cancellationNotice } from "./cancelMail.js";
import { contractMessage, withdrawalMessage, withdrawalNotice } from "./contractMail.js";
import { legalReady } from "../src/legal/owner.js";

/**
 * Fakundiae Pro: a Stripe subscription (5 € / month or 50 € / year, 48-hour
 * trial). Stripe is the source of truth; this module keeps a small copy per
 * account in the same Redis as the accounts, so the app can ask "is this
 * person Pro?" without calling Stripe on every launch.
 *
 *   fk:sub:{email}      → Entitlement     (written only by the webhook)
 *   fk:cus:{email}      → Stripe customer id
 *   fk:cusmail:{cus_id} → email           (how a webhook finds the account)
 *
 * The prices are found by lookup key, so the same code runs against the
 * sandbox and the live account without any price ids in the settings.
 */

export const PRICE_KEYS = { month: "fakundiae_pro_monthly", year: "fakundiae_pro_yearly" } as const;
export type Interval = keyof typeof PRICE_KEYS;

/** 48 hours. Stripe counts trials in whole days. */
export const TRIAL_DAYS = 2;

/** Status values that unlock Pro. past_due keeps it while Stripe retries the card. */
const PRO_STATUSES = new Set(["trialing", "active", "past_due"]);

export interface Entitlement {
  status: string;
  /** Unix seconds; end of the trial, or null when there was none. */
  trialEnd: number | null;
  /** Unix seconds; when the current period ends (the next charge, or the end of access). */
  periodEnd: number | null;
  cancelAtPeriodEnd: boolean;
  interval: Interval | null;
  /** Unix ms of the Stripe event this came from; an older event never overwrites a newer one. */
  eventAt: number;
}

export const isPro = (e: Entitlement | null): boolean => !!e && PRO_STATUSES.has(e.status);

const json = (status: number, body: unknown): Out => ({ status, body: JSON.stringify(body) });

export function getStripe(env: Env): Stripe | null {
  return env.STRIPE_SECRET_KEY ? new Stripe(env.STRIPE_SECRET_KEY) : null;
}

/** What the app is told. Never includes Stripe ids. */
function publicView(e: Entitlement | null) {
  return {
    pro: isPro(e),
    status: e?.status ?? "none",
    trialEnd: e?.status === "trialing" ? e.trialEnd : null,
    periodEnd: e?.periodEnd ?? null,
    cancelAtPeriodEnd: e?.cancelAtPeriodEnd ?? false,
    interval: e?.interval ?? null,
    // Only someone who has never subscribed gets the 48 hours.
    trialAvailable: !e,
  };
}

export async function handleBilling(
  bodyText: string,
  env: Env,
  ip: string,
  storeOverride?: Store,
  stripeOverride?: Stripe,
  mailerOverride?: Mailer,
): Promise<Out> {
  if (bodyText.length > 10_000) return json(413, { error: "too_large" });
  const store: Store | null = storeOverride ?? (getRedis(env) as unknown as Store | null);
  if (!store) return json(503, { error: "unavailable" });

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(bodyText);
  } catch {
    return json(400, { error: "bad_json" });
  }
  if (!body || typeof body !== "object") return json(400, { error: "bad_request" });

  // Cancelling needs no sign-in: the law asks for a button anyone can reach (§ 312k BGB).
  if (body.action === "cancel" || body.action === "withdraw") {
    const mailer = mailerOverride ?? resendMailer(env);
    if (!mailer) return json(503, { error: "unavailable" });
    const handle = body.action === "cancel" ? cancel : withdraw;
    return handle(store, stripeOverride ?? getStripe(env), mailer, ip, body);
  }

  const auth = await authenticate(store, body.token);
  if (!auth) return json(401, { error: "signed_out" });
  if (auth.user.verified === false) return json(403, { error: "unverified" });
  const { email } = auth;

  if (body.action === "plan") {
    return json(200, publicView(await store.get<Entitlement>(`fk:sub:${email}`)));
  }

  if (body.action !== "checkout" && body.action !== "portal") return json(400, { error: "bad_request" });

  // Starting a checkout or opening the portal creates objects at Stripe: limit it per account.
  const key = `fk:billing:${email}`;
  const n = await store.incr(key);
  if (n === 1) await store.expire(key, 60 * 60);
  if (n > 30) return json(429, { error: "too_many_attempts" });

  const stripe = stripeOverride ?? getStripe(env);
  if (!stripe) return json(503, { error: "billing_unavailable" });

  try {
    return body.action === "checkout"
      ? await checkout(store, stripe, env, email, body)
      : await portal(store, stripe, env, email);
  } catch (err) {
    console.error("billing failed", err);
    return json(502, { error: "billing_failed" });
  }
}

/** The Stripe customer for this account, created on first use. */
async function customerFor(store: Store, stripe: Stripe, email: string): Promise<string> {
  const existing = await store.get<string>(`fk:cus:${email}`);
  if (existing) return existing;
  const customer = await stripe.customers.create({ email });
  await store.set(`fk:cus:${email}`, customer.id);
  await store.set(`fk:cusmail:${customer.id}`, email);
  return customer.id;
}

async function checkout(
  store: Store,
  stripe: Stripe,
  env: Env,
  email: string,
  body: Record<string, unknown>,
): Promise<Out> {
  const interval: Interval = body.interval === "year" ? "year" : "month";
  // The one consent box: AGB and withdrawal notice, 18 or over, start right away.
  if (body.consent !== true) return json(400, { error: "consent_required" });
  // Real money is only taken once every legal fact is in owner.ts. Test keys stay usable.
  if (/^(sk|rk)_live_/.test(env.STRIPE_SECRET_KEY ?? "") && !legalReady()) return json(503, { error: "billing_unavailable" });
  const metadata = { consent_at: new Date().toISOString(), consent: "terms,withdrawal_notice,age_18,immediate_start,pro_rata_on_withdrawal", lang: body.lang === "de" ? "de" : "en" };
  const existing = await store.get<Entitlement>(`fk:sub:${email}`);
  // Already subscribed: a second subscription would double-charge. Send them to the portal instead.
  if (isPro(existing)) return json(409, { error: "already_pro" });

  const prices = await stripe.prices.list({ lookup_keys: [PRICE_KEYS[interval]], active: true, limit: 1 });
  const price = prices.data[0];
  if (!price) return json(503, { error: "billing_unavailable" });

  const customer = await customerFor(store, stripe, email);
  const base = appUrl(env);
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer,
    line_items: [{ price: price.id, quantity: 1 }],
    // The trial is for first-timers only: anyone who has ever subscribed pays from day one.
    subscription_data: existing ? { metadata } : { trial_period_days: TRIAL_DAYS, metadata },
    // Without a trial the card is always asked for; with one it must be too, so the
    // subscription turns into a paid one on its own unless the person cancels in time.
    payment_method_collection: "always",
    locale: body.lang === "de" ? "de" : "en",
    // The terms name the owner as the seller and Stripe only as the payment processor, so
    // Stripe's Managed Payments (Stripe as seller, which also demands a product tax code
    // and refuses custom_text) is switched off here even if the account has it on by default.
    managed_payments: { enabled: false },
    success_url: `${base}/app/settings?checkout=success`,
    cancel_url: `${base}/app/settings?checkout=cancelled`,
    integration_identifier: "fakundiae_pro_checkout_kqzvmwxe",
  });
  if (!session.url) return json(502, { error: "billing_failed" });
  return json(200, { url: session.url });
}

async function portal(store: Store, stripe: Stripe, env: Env, email: string): Promise<Out> {
  const customer = await store.get<string>(`fk:cus:${email}`);
  if (!customer) return json(404, { error: "no_subscription" });
  const session = await stripe.billingPortal.sessions.create({
    customer,
    return_url: `${appUrl(env)}/app/settings`,
  });
  return json(200, { url: session.url });
}

/* ————— The cancel button ————— */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function overLimit(store: Store, key: string, max: number, seconds: number): Promise<boolean> {
  const n = await store.incr(key);
  if (n === 1) await store.expire(key, seconds);
  return n > max;
}

/** Ends every running subscription at the end of its period. Returns that end (Unix seconds), or null if none runs. */
async function endAtPeriodEnd(store: Store, stripe: Stripe | null, email: string): Promise<number | null> {
  const customer = await store.get<string>(`fk:cus:${email}`);
  if (!customer) return null;
  if (!stripe) throw new Error("billing_unavailable");
  const subs = await stripe.subscriptions.list({ customer, status: "all", limit: 10 });
  let end: number | null = null;
  for (const s of subs.data) {
    if (!PRO_STATUSES.has(s.status)) continue;
    const updated = await stripe.subscriptions.update(s.id, { cancel_at_period_end: true });
    end = Math.max(end ?? 0, toEntitlement(updated, 0).periodEnd ?? 0) || null;
  }
  return end;
}

/**
 * The answer on screen is the same whether or not the address has an account,
 * so the page can't be used to find out who does. What was found goes only to
 * that mailbox. The owner gets a copy of every notice: a cancellation counts
 * even when Stripe or the account lookup fails, and then it is done by hand.
 */
async function cancel(
  store: Store,
  stripe: Stripe | null,
  mailer: Mailer,
  ip: string,
  body: Record<string, unknown>,
): Promise<Out> {
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const email = text(body.email, 254).toLowerCase();
  const name = text(body.name, 100);
  const reason = text(body.reason, 1000);
  const important = body.kind === "important";
  const lang: Lang = body.lang === "en" ? "en" : "de";
  if (!name || !EMAIL.test(email)) return json(400, { error: "bad_request" });
  if (
    (await overLimit(store, `fk:cancelip:${ip}`, 10, 60 * 60)) ||
    (await overLimit(store, `fk:cancelmail:${email}`, 5, 24 * 60 * 60))
  ) {
    return json(429, { error: "too_many_attempts" });
  }

  const received = new Date();
  let end: number | null = null;
  let failed = false;
  try {
    end = await endAtPeriodEnd(store, stripe, email);
  } catch (err) {
    console.error("cancellation failed at Stripe", err);
    failed = true;
  }

  try {
    await mailer(cancellationNotice({ email, name, reason, important, received, end, failed }));
    await mailer(cancellationMessage({ lang, to: email, important, received, end, failed }));
  } catch (err) {
    console.error("cancellation mail failed", err);
    return json(502, { error: "mail_failed" });
  }
  return json(200, { received: received.toISOString() });
}

/* ————— The withdrawal button ————— */

/**
 * Art. 11a of Directive 2011/83 (§ 356a BGB). Anyone can send it, so nothing
 * irreversible happens here: renewal is switched off, which the person can undo,
 * and the owner checks the notice and refunds by hand.
 */
async function withdraw(
  store: Store,
  stripe: Stripe | null,
  mailer: Mailer,
  ip: string,
  body: Record<string, unknown>,
): Promise<Out> {
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const email = text(body.email, 254).toLowerCase();
  const name = text(body.name, 100);
  const ordered = text(body.ordered, 40);
  const lang: Lang = body.lang === "en" ? "en" : "de";
  if (!name || !EMAIL.test(email)) return json(400, { error: "bad_request" });
  if (
    (await overLimit(store, `fk:withdrawip:${ip}`, 10, 60 * 60)) ||
    (await overLimit(store, `fk:withdrawmail:${email}`, 5, 24 * 60 * 60))
  ) {
    return json(429, { error: "too_many_attempts" });
  }

  const received = new Date();
  let found = false;
  let failed = false;
  try {
    found = (await endAtPeriodEnd(store, stripe, email)) !== null;
  } catch (err) {
    console.error("stopping renewal after a withdrawal failed", err);
    failed = true;
  }

  const notice = { name, email, ordered, received, lang };
  try {
    await mailer(withdrawalNotice({ ...notice, found, failed }));
    await mailer(withdrawalMessage(notice));
  } catch (err) {
    console.error("withdrawal mail failed", err);
    return json(502, { error: "mail_failed" });
  }
  return json(200, { received: received.toISOString() });
}

/* ————— Stripe → us ————— */

function toEntitlement(sub: Stripe.Subscription, eventAt: number): Entitlement {
  const item = sub.items.data[0];
  const key = item?.price?.lookup_key;
  // The period end sits on the subscription item in current API versions.
  const periodEnd =
    (item as unknown as { current_period_end?: number } | undefined)?.current_period_end ??
    (sub as unknown as { current_period_end?: number }).current_period_end ??
    null;
  return {
    status: sub.status,
    trialEnd: sub.trial_end ?? null,
    periodEnd,
    // A cancellation can arrive as either field: the portal sets cancel_at.
    cancelAtPeriodEnd: sub.cancel_at_period_end || !!sub.cancel_at,
    interval: key === PRICE_KEYS.year ? "year" : key === PRICE_KEYS.month ? "month" : null,
    eventAt,
  };
}

const HANDLED = new Set([
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
]);

/**
 * Stripe's notifications. The signature is checked against the raw body first,
 * so nobody can fake a payment by posting to this address.
 */
export async function handleStripeWebhook(
  rawBody: string,
  signature: string | undefined,
  env: Env,
  storeOverride?: Store,
  stripeOverride?: Stripe,
  mailerOverride?: Mailer,
): Promise<Out> {
  const stripe = stripeOverride ?? getStripe(env);
  const secret = env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) return json(503, { error: "billing_unavailable" });
  if (!signature) return json(400, { error: "bad_signature" });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, secret);
  } catch {
    return json(400, { error: "bad_signature" });
  }

  // Events we don't act on are acknowledged, or Stripe keeps retrying them.
  if (!HANDLED.has(event.type)) return json(200, { received: true });

  const store: Store | null = storeOverride ?? (getRedis(env) as unknown as Store | null);
  if (!store) return json(503, { error: "unavailable" });

  const sub = event.data.object as Stripe.Subscription;
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const email = await store.get<string>(`fk:cusmail:${customerId}`);
  // A customer we never created (e.g. made by hand in the Dashboard): nothing to unlock.
  if (!email) return json(200, { received: true });

  const eventAt = event.created * 1000;
  const current = await store.get<Entitlement>(`fk:sub:${email}`);
  if (current && current.eventAt > eventAt) return json(200, { received: true });

  const entitlement = toEntitlement(sub, eventAt);
  await store.set(`fk:sub:${email}`, entitlement);

  // The contract confirmation on a durable medium, once per subscription.
  const mailer = mailerOverride ?? resendMailer(env);
  const sentKey = `fk:confirm:${sub.id}`;
  if (mailer && (sub.status === "trialing" || sub.status === "active") && !(await store.get(sentKey))) {
    try {
      await mailer(
        contractMessage({
          to: email,
          lang: sub.metadata?.lang === "en" ? "en" : "de",
          interval: entitlement.interval,
          trialEnd: sub.status === "trialing" ? entitlement.trialEnd : null,
          concluded: new Date(eventAt),
        }),
      );
    } catch (err) {
      console.error("contract confirmation failed", err);
      return json(500, { error: "mail_failed" }); // Stripe sends the event again
    }
    await store.set(sentKey, 1, { ex: 400 * 24 * 60 * 60 });
  }
  return json(200, { received: true });
}

/**
 * Called when an account is deleted: a subscription must not outlive the
 * account it unlocks. Throws if Stripe can't be reached, so the account is
 * kept rather than left billing with nobody to cancel it.
 */
export async function cancelForDeletedAccount(
  store: Store,
  env: Env,
  email: string,
  stripeOverride?: Stripe,
): Promise<void> {
  const [customer, ent] = await Promise.all([
    store.get<string>(`fk:cus:${email}`),
    store.get<Entitlement>(`fk:sub:${email}`),
  ]);
  if (customer && isPro(ent)) {
    const stripe = stripeOverride ?? getStripe(env);
    if (!stripe) throw new Error("billing_unavailable");
    const subs = await stripe.subscriptions.list({ customer, status: "all", limit: 10 });
    for (const s of subs.data) {
      if (PRO_STATUSES.has(s.status)) await stripe.subscriptions.cancel(s.id);
    }
  }
  await store.del(`fk:sub:${email}`, `fk:cus:${email}`);
  if (customer) await store.del(`fk:cusmail:${customer}`);
}
