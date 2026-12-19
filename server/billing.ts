import Stripe from "stripe";
import { authenticate, type Env, type Out, type Store } from "./account.js";
import { custKey, isPro, subKey, type Entitlement, type Plan } from "./entitlement.js";
import { appUrl } from "./mail.js";
import { getRedis } from "./redis.js";

/**
 * Fakundiae Pro, sold through Stripe Checkout (Stripe hosts the payment page,
 * so card details never reach this server).
 *
 *   browser → /api/billing  { action: "status" | "checkout" | "portal", token }
 *   Stripe  → /api/stripe-webhook   (the only thing that grants or removes Pro)
 *
 * The browser's own "I paid" is never trusted: coming back from Checkout only
 * makes the app ask for the status again, and the status is whatever the
 * webhook last wrote (server/entitlement.ts).
 *
 * Pro is switched on only when all four of these are set, so deploying this
 * before Stripe is configured locks nobody out:
 *   STRIPE_SECRET_KEY, STRIPE_PRICE_ID_MONTHLY, STRIPE_PRICE_ID_YEARLY, STRIPE_WEBHOOK_SECRET
 * Optional: STRIPE_AUTOMATIC_TAX=1 (once Stripe Tax is set up), APP_URL.
 */

export const MAX_BILLING_BODY_CHARS = 10_000;
export const TRIAL_DAYS = 7;
/** Checkout / portal links one account may ask for per hour. */
const MAX_LINKS_PER_HOUR = 20;
const WINDOW_SEC = 60 * 60;

/** The part of the Stripe client this module uses — lets tests pass a fake. */
export interface StripeLike {
  checkout: { sessions: { create(params: Stripe.Checkout.SessionCreateParams): Promise<{ url: string | null }> } };
  billingPortal: { sessions: { create(params: Stripe.BillingPortal.SessionCreateParams): Promise<{ url: string }> } };
  webhooks: { constructEvent(payload: string, header: string, secret: string): { id: string; type: string; created: number; data: { object: unknown } } };
}

const json = (status: number, body: unknown): Out => ({ status, body: JSON.stringify(body) });

/** True when Stripe is fully set up. Until then the app has no paywall at all. */
export function billingEnabled(env: Env): boolean {
  return !!(env.STRIPE_SECRET_KEY && env.STRIPE_PRICE_ID_MONTHLY && env.STRIPE_PRICE_ID_YEARLY && env.STRIPE_WEBHOOK_SECRET);
}

function stripeFor(env: Env, override?: StripeLike): StripeLike {
  return override ?? (new Stripe(env.STRIPE_SECRET_KEY as string) as unknown as StripeLike);
}

/* ————— The browser's calls ————— */

export async function handleBilling(
  bodyText: string,
  env: Env,
  _ip: string,
  storeOverride?: Store,
  stripeOverride?: StripeLike,
): Promise<Out> {
  if (bodyText.length > MAX_BILLING_BODY_CHARS) return json(413, { error: "too_large" });
  const store: Store | null = storeOverride ?? (getRedis(env) as unknown as Store | null);
  if (!store) return json(503, { error: "unavailable" });

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(bodyText);
  } catch {
    return json(400, { error: "bad_json" });
  }
  if (!body || typeof body !== "object") return json(400, { error: "bad_request" });

  const auth = await authenticate(store, body.token);
  if (!auth) return json(401, { error: "signed_out" });
  if (auth.user.verified === false) return json(403, { error: "unverified" });
  const { email } = auth;

  // Not set up yet: say so, so the app shows everything and no paywall.
  if (!billingEnabled(env)) {
    if (body.action === "status") return json(200, { enabled: false });
    return json(503, { error: "billing_off" });
  }

  const ent = await store.get<Entitlement>(subKey(email));

  switch (body.action) {
    case "status":
      return json(200, statusOf(ent));
    case "checkout":
    case "portal": {
      const n = await store.incr(`fk:bill:${email}`);
      if (n === 1) await store.expire(`fk:bill:${email}`, WINDOW_SEC);
      if (n > MAX_LINKS_PER_HOUR) return json(429, { error: "too_many_attempts" });
      return body.action === "checkout" ? checkout(env, email, ent, body, stripeOverride) : portal(env, ent, stripeOverride);
    }
    default:
      return json(400, { error: "bad_action" });
  }
}

/** What the app is told. Times in milliseconds, which is what the app's Date wants. */
function statusOf(ent: Entitlement | null) {
  return {
    enabled: true,
    pro: isPro(ent),
    status: ent?.status ?? null,
    plan: ent?.plan ?? null,
    trialEnd: ent?.trialEnd ? ent.trialEnd * 1000 : null,
    periodEnd: ent?.periodEnd ? ent.periodEnd * 1000 : null,
    cancelAtPeriodEnd: !!ent?.cancelAtPeriodEnd,
    canTrial: !ent?.hadTrial,
  };
}

async function checkout(
  env: Env,
  email: string,
  ent: Entitlement | null,
  body: Record<string, unknown>,
  stripeOverride?: StripeLike,
): Promise<Out> {
  if (body.plan !== "monthly" && body.plan !== "yearly") return json(400, { error: "bad_plan" });
  if (isPro(ent)) return json(409, { error: "already_pro" });
  const price = body.plan === "monthly" ? env.STRIPE_PRICE_ID_MONTHLY : env.STRIPE_PRICE_ID_YEARLY;
  const base = appUrl(env);
  try {
    const session = await stripeFor(env, stripeOverride).checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price, quantity: 1 }],
      // A returning customer keeps their Stripe customer; a new one is made from the email.
      ...(ent?.customerId ? { customer: ent.customerId } : { customer_email: email }),
      client_reference_id: email,
      metadata: { email },
      subscription_data: {
        metadata: { email },
        // One free trial per person, not one per sign-up.
        ...(ent?.hadTrial ? {} : { trial_period_days: TRIAL_DAYS }),
      },
      locale: body.lang === "de" ? "de" : "en",
      billing_address_collection: "required",
      allow_promotion_codes: true,
      ...(env.STRIPE_AUTOMATIC_TAX === "1" ? { automatic_tax: { enabled: true } } : {}),
      success_url: `${base}/app/?checkout=success`,
      cancel_url: `${base}/app/?checkout=cancel`,
    });
    if (!session.url) return json(502, { error: "checkout_failed" });
    return json(200, { url: session.url });
  } catch (err) {
    console.error("billing: checkout failed", err);
    return json(502, { error: "checkout_failed" });
  }
}

async function portal(env: Env, ent: Entitlement | null, stripeOverride?: StripeLike): Promise<Out> {
  if (!ent?.customerId) return json(404, { error: "no_customer" });
  try {
    const session = await stripeFor(env, stripeOverride).billingPortal.sessions.create({
      customer: ent.customerId,
      return_url: `${appUrl(env)}/app/settings`,
    });
    return json(200, { url: session.url });
  } catch (err) {
    console.error("billing: portal failed", err);
    return json(502, { error: "portal_failed" });
  }
}

/* ————— Stripe's calls ————— */

interface SubscriptionObject {
  id: string;
  customer: string | { id: string };
  status: string;
  metadata?: Record<string, string>;
  trial_end?: number | null;
  current_period_end?: number;
  cancel_at_period_end?: boolean;
  items?: { data?: Array<{ price?: { id?: string }; current_period_end?: number }> };
}

interface CheckoutSessionObject {
  customer?: string | { id: string } | null;
  subscription?: string | { id: string } | null;
  client_reference_id?: string | null;
  metadata?: Record<string, string>;
}

const idOf = (v: string | { id: string } | null | undefined): string | undefined => (typeof v === "string" ? v : v?.id);

export async function handleStripeWebhook(
  rawBody: string,
  signature: string | undefined,
  env: Env,
  storeOverride?: Store,
  stripeOverride?: StripeLike,
): Promise<Out> {
  if (!billingEnabled(env)) return json(503, { error: "billing_off" });
  if (!signature) return json(400, { error: "bad_signature" });
  const store: Store | null = storeOverride ?? (getRedis(env) as unknown as Store | null);
  if (!store) return json(503, { error: "unavailable" });

  let event: ReturnType<StripeLike["webhooks"]["constructEvent"]>;
  try {
    event = stripeFor(env, stripeOverride).webhooks.constructEvent(rawBody, signature, env.STRIPE_WEBHOOK_SECRET as string);
  } catch {
    // Not signed by Stripe (or the wrong secret): nothing in it is believed.
    return json(400, { error: "bad_signature" });
  }

  try {
    if (event.type === "checkout.session.completed") {
      await onCheckoutCompleted(store, event.data.object as CheckoutSessionObject);
    } else if (
      event.type === "customer.subscription.created" ||
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.deleted"
    ) {
      await onSubscription(store, env, event.created, event.data.object as SubscriptionObject);
    }
  } catch (err) {
    // A 500 makes Stripe send the event again later.
    console.error("billing: webhook failed", event.type, err);
    return json(500, { error: "server_error" });
  }
  return json(200, { received: true });
}

/** Links the Stripe customer to the account. The subscription events carry the status. */
async function onCheckoutCompleted(store: Store, session: CheckoutSessionObject): Promise<void> {
  const email = (session.client_reference_id || session.metadata?.email || "").toLowerCase();
  const customerId = idOf(session.customer);
  if (!email || !customerId) return;
  await store.set(custKey(customerId), email);
  const existing = await store.get<Entitlement>(subKey(email));
  if (!existing) {
    // Placeholder, not Pro: the subscription event that follows (or came first) sets the status.
    await store.set(subKey(email), {
      customerId,
      subscriptionId: idOf(session.subscription),
      status: "incomplete",
      eventAt: 0,
    } satisfies Entitlement);
  }
}

async function onSubscription(store: Store, env: Env, eventAt: number, sub: SubscriptionObject): Promise<void> {
  const customerId = idOf(sub.customer);
  if (!customerId) return;
  const email = (sub.metadata?.email || (await store.get<string>(custKey(customerId))) || "").toLowerCase();
  if (!email) return;

  const existing = await store.get<Entitlement>(subKey(email));
  // Stripe doesn't promise order. An older event must not undo a newer one.
  if (existing && existing.eventAt > eventAt) return;

  const priceId = sub.items?.data?.[0]?.price?.id;
  const plan: Plan | undefined =
    priceId === env.STRIPE_PRICE_ID_MONTHLY ? "monthly" : priceId === env.STRIPE_PRICE_ID_YEARLY ? "yearly" : existing?.plan;
  // The period end moved onto the subscription item in newer Stripe API versions.
  const periodEnd = sub.items?.data?.[0]?.current_period_end ?? sub.current_period_end ?? null;

  const next: Entitlement = {
    customerId,
    subscriptionId: sub.id,
    status: sub.status,
    plan,
    trialEnd: sub.trial_end ?? null,
    periodEnd,
    cancelAtPeriodEnd: !!sub.cancel_at_period_end,
    hadTrial: !!existing?.hadTrial || sub.trial_end != null || sub.status === "trialing",
    eventAt,
  };
  await store.set(subKey(email), next);
  await store.set(custKey(customerId), email);
}
