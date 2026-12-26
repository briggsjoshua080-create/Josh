import { describe, it, expect, vi } from "vitest";
import Stripe from "stripe";
import { handleAccount } from "../../server/account";
import {
  cancelForDeletedAccount,
  handleBilling,
  handleStripeWebhook,
  isPro,
  PRICE_KEYS,
  TRIAL_DAYS,
  type Entitlement,
} from "../../server/billing";
import { legalReady, PRO_PRICES } from "../../src/legal/owner";
import { memoryStore } from "../helpers/memoryStore";

type Store = ReturnType<typeof memoryStore>;

async function signedIn(store: Store, email = "josh@example.com") {
  const out = await handleAccount(JSON.stringify({ action: "signin", email, password: "correct horse" }), {}, "1.1.1.1", store);
  return JSON.parse(out.body).token as string;
}

/** Just the parts of the Stripe client the billing code touches. */
function fakeStripe() {
  const calls = { checkout: [] as Record<string, unknown>[], cancelled: [] as string[] };
  const stripe = {
    prices: { list: vi.fn(async ({ lookup_keys }: { lookup_keys: string[] }) => ({ data: [{ id: `price_${lookup_keys[0]}` }] })) },
    customers: { create: vi.fn(async () => ({ id: "cus_1" })) },
    checkout: {
      sessions: {
        create: vi.fn(async (params: Record<string, unknown>) => {
          calls.checkout.push(params);
          return { url: "https://checkout.stripe.test/session" };
        }),
      },
    },
    billingPortal: { sessions: { create: vi.fn(async () => ({ url: "https://billing.stripe.test/portal" })) } },
    subscriptions: {
      list: vi.fn(async () => ({ data: [{ id: "sub_1", status: "active" }] })),
      cancel: vi.fn(async (id: string) => void calls.cancelled.push(id)),
    },
  };
  return { stripe: stripe as unknown as Stripe, calls, raw: stripe };
}

const billing = async (store: Store, stripe: Stripe | undefined, body: unknown) => {
  const out = await handleBilling(JSON.stringify(body), { STRIPE_SECRET_KEY: stripe ? "sk_test_x" : undefined }, "1.1.1.1", store, stripe);
  return { status: out.status, data: JSON.parse(out.body) };
};

describe("one source of truth for the trial", () => {
  it("the trial the code gives is the trial the legal pages promise", () => {
    expect(TRIAL_DAYS).toBe(PRO_PRICES.trialDays);
  });
});

describe("plan", () => {
  it("is free until Stripe says otherwise", async () => {
    const store = memoryStore();
    const token = await signedIn(store);
    const out = await billing(store, undefined, { action: "plan", token });
    expect(out.status).toBe(200);
    expect(out.data).toMatchObject({ pro: false, status: "none", trialAvailable: true });
  });

  it("needs a signed-in account", async () => {
    const out = await billing(memoryStore(), undefined, { action: "plan", token: "x".repeat(64) });
    expect(out.status).toBe(401);
  });

  it("treats trialing, active and past_due as Pro, and nothing else", () => {
    const ent = (status: string): Entitlement => ({ status, trialEnd: null, periodEnd: null, cancelAtPeriodEnd: false, interval: null, eventAt: 1 });
    for (const s of ["trialing", "active", "past_due"]) expect(isPro(ent(s))).toBe(true);
    for (const s of ["canceled", "incomplete", "incomplete_expired", "unpaid", "paused"]) expect(isPro(ent(s))).toBe(false);
    expect(isPro(null)).toBe(false);
  });
});

describe("checkout", () => {
  it("starts a 48-hour trial, asks for the card, and uses the price by its lookup key", async () => {
    const store = memoryStore();
    const token = await signedIn(store);
    const { stripe, calls } = fakeStripe();
    const out = await billing(store, stripe, { action: "checkout", token, interval: "year", lang: "de", consent: true });
    expect(out).toMatchObject({ status: 200, data: { url: "https://checkout.stripe.test/session" } });
    const params = calls.checkout[0];
    expect(params).toMatchObject({
      mode: "subscription",
      customer: "cus_1",
      line_items: [{ price: `price_${PRICE_KEYS.year}`, quantity: 1 }],
      subscription_data: { trial_period_days: TRIAL_DAYS, metadata: { consent: "terms,withdrawal_notice,age_18,immediate_start,pro_rata_on_withdrawal" } },
      payment_method_collection: "always",
      locale: "de",
    });
    expect(params).not.toHaveProperty("payment_method_types");
    expect(params.managed_payments).toEqual({ enabled: false });
    // Stripe refuses custom_text while Managed Payments is on (it is on by default on this account).
    expect(params).not.toHaveProperty("custom_text");
    expect(TRIAL_DAYS * 24).toBe(48);
  });

  it("defaults to monthly", async () => {
    const store = memoryStore();
    const token = await signedIn(store);
    const { stripe, calls } = fakeStripe();
    await billing(store, stripe, { action: "checkout", token, consent: true });
    expect(calls.checkout[0].line_items).toEqual([{ price: `price_${PRICE_KEYS.month}`, quantity: 1 }]);
  });

  it("gives no second trial to someone who has subscribed before", async () => {
    const store = memoryStore();
    const token = await signedIn(store);
    await store.set("fk:sub:josh@example.com", { status: "canceled", trialEnd: 1, periodEnd: 1, cancelAtPeriodEnd: false, interval: "month", eventAt: 1 });
    const { stripe, calls } = fakeStripe();
    await billing(store, stripe, { action: "checkout", token, consent: true });
    expect(calls.checkout[0].subscription_data).not.toHaveProperty("trial_period_days");
    const plan = await billing(store, stripe, { action: "plan", token });
    expect(plan.data.trialAvailable).toBe(false);
  });

  it("refuses a second subscription while one is running", async () => {
    const store = memoryStore();
    const token = await signedIn(store);
    await store.set("fk:sub:josh@example.com", { status: "active", trialEnd: null, periodEnd: 9, cancelAtPeriodEnd: false, interval: "month", eventAt: 1 });
    const { stripe, calls } = fakeStripe();
    const out = await billing(store, stripe, { action: "checkout", token, consent: true });
    expect(out).toMatchObject({ status: 409, data: { error: "already_pro" } });
    expect(calls.checkout).toHaveLength(0);
  });

  it("says billing is unavailable without a Stripe key, and when the price is missing", async () => {
    const store = memoryStore();
    const token = await signedIn(store);
    expect((await billing(store, undefined, { action: "checkout", token, consent: true })).data.error).toBe("billing_unavailable");
    const { stripe, raw } = fakeStripe();
    raw.prices.list.mockResolvedValueOnce({ data: [] });
    expect((await billing(store, stripe, { action: "checkout", token, consent: true })).data.error).toBe("billing_unavailable");
  });

  it("opens the portal only for someone who has a Stripe customer", async () => {
    const store = memoryStore();
    const token = await signedIn(store);
    const { stripe } = fakeStripe();
    expect((await billing(store, stripe, { action: "portal", token })).status).toBe(404);
    await billing(store, stripe, { action: "checkout", token, consent: true }); // creates the customer
    expect((await billing(store, stripe, { action: "portal", token })).data.url).toBe("https://billing.stripe.test/portal");
  });
});

describe("consent", () => {
  it("starts no checkout without the ticked box", async () => {
    const store = memoryStore();
    const token = await signedIn(store);
    const { stripe, calls } = fakeStripe();
    const out = await billing(store, stripe, { action: "checkout", token });
    expect(out).toMatchObject({ status: 400, data: { error: "consent_required" } });
    expect(calls.checkout).toHaveLength(0);
  });
});

describe("cancel button", () => {
  const notice = { action: "cancel", name: "Jo", email: "Josh@example.com ", kind: "ordinary", lang: "de" };
  const run = async (store: Store, stripe: Stripe, body: unknown = notice) => {
    const mails: { to: string; text: string }[] = [];
    const out = await handleBilling(JSON.stringify(body), {}, "2.2.2.2", store, stripe, async (m) => void mails.push(m));
    return { status: out.status, data: JSON.parse(out.body), mails };
  };
  const withSub = async () => {
    const store = memoryStore();
    await store.set("fk:cus:josh@example.com", "cus_1");
    const { stripe, raw } = fakeStripe();
    const update = vi.fn(async () => ({ status: "active", items: { data: [{ current_period_end: 2_000_000_000 }] } }));
    Object.assign(raw.subscriptions, { update });
    return { store, stripe, update, raw };
  };

  it("ends the subscription at period end without sign-in, and confirms by mail", async () => {
    const { store, stripe, update } = await withSub();
    const out = await run(store, stripe);
    expect(out.status).toBe(200);
    expect(update).toHaveBeenCalledWith("sub_1", { cancel_at_period_end: true });
    expect(out.mails.map((m) => m.to)).toEqual(["joshua.briggs@fakundiae.com", "josh@example.com"]);
    expect(out.mails[1].text).toContain("2033");
  });

  it("answers an unknown address the same way and changes nothing", async () => {
    const { stripe, update } = await withSub();
    const out = await run(memoryStore(), stripe);
    expect(out.status).toBe(200);
    expect(Object.keys(out.data)).toEqual(["received"]);
    expect(update).not.toHaveBeenCalled();
  });

  it("still records the notice when Stripe fails, for the owner to do by hand", async () => {
    const { store, stripe, raw } = await withSub();
    raw.subscriptions.list.mockRejectedValueOnce(new Error("down"));
    const out = await run(store, stripe);
    expect(out.status).toBe(200);
    expect(out.mails[0].text).toContain("VON HAND");
  });

  it("needs a name and an email address", async () => {
    const { store, stripe } = await withSub();
    expect((await run(store, stripe, { ...notice, name: "" })).status).toBe(400);
    expect((await run(store, stripe, { ...notice, email: "nope" })).status).toBe(400);
  });
});

describe("withdrawal button", () => {
  const notice = { action: "withdraw", name: "Jo", email: "Josh@example.com", ordered: "", lang: "de" };
  const run = async (store: Store, stripe: Stripe, body: unknown = notice) => {
    const mails: { to: string; text: string }[] = [];
    const out = await handleBilling(JSON.stringify(body), {}, "3.3.3.3", store, stripe, async (m) => void mails.push(m));
    return { status: out.status, mails };
  };

  it("stops renewal without cancelling outright, and acknowledges with date and content", async () => {
    const store = memoryStore();
    await store.set("fk:cus:josh@example.com", "cus_1");
    const { stripe, raw, calls } = fakeStripe();
    const update = vi.fn(async () => ({ status: "active", items: { data: [{ current_period_end: 2_000_000_000 }] } }));
    Object.assign(raw.subscriptions, { update });
    const out = await run(store, stripe);
    expect(out.status).toBe(200);
    expect(update).toHaveBeenCalledWith("sub_1", { cancel_at_period_end: true });
    expect(calls.cancelled).toEqual([]);
    expect(out.mails.map((m) => m.to)).toEqual(["joshua.briggs@fakundiae.com", "josh@example.com"]);
    expect(out.mails[1].text).toContain("Ich widerrufe");
    expect(out.mails[1].text).toMatch(/\d{4} um \d{2}:\d{2}/);
  });

  it("needs a name and an email address", async () => {
    expect((await run(memoryStore(), fakeStripe().stripe, { ...notice, name: "" })).status).toBe(400);
  });
});

describe("contract confirmation", () => {
  const real = new Stripe("sk_test_x");
  const payload = JSON.stringify({
    id: "evt_1",
    object: "event",
    type: "customer.subscription.created",
    created: 100,
    data: {
      object: {
        id: "sub_1",
        customer: "cus_1",
        status: "trialing",
        trial_end: 2_000_000_000,
        metadata: { lang: "de" },
        items: { data: [{ price: { lookup_key: PRICE_KEYS.year } }] },
      },
    },
  });
  const send = (store: Store, mailer: (m: { to: string; text: string }) => Promise<void>) =>
    handleStripeWebhook(
      payload,
      real.webhooks.generateTestHeaderString({ payload, secret: "whsec_test" }),
      { STRIPE_WEBHOOK_SECRET: "whsec_test" },
      store,
      real,
      mailer,
    );

  it("is sent once, with the withdrawal notice and form, and retried if the mail fails", async () => {
    const store = memoryStore();
    await store.set("fk:cusmail:cus_1", "josh@example.com");
    expect((await send(store, async () => Promise.reject(new Error("down")))).status).toBe(500);
    const mails: { to: string; text: string }[] = [];
    const ok = async (m: { to: string; text: string }) => void mails.push(m);
    await send(store, ok);
    await send(store, ok);
    expect(mails).toHaveLength(1);
    for (const must of ["50,00 €", "Widerrufsbelehrung", "Muster-Widerrufsformular", "/widerrufen"]) {
      expect(mails[0].text).toContain(must);
    }
  });
});

describe("live keys", () => {
  it("take no money while a legal fact is missing", async () => {
    const store = memoryStore();
    const token = await signedIn(store);
    const { stripe, calls } = fakeStripe();
    const out = await handleBilling(JSON.stringify({ action: "checkout", token, consent: true }), { STRIPE_SECRET_KEY: "sk_live_x" }, "1.1.1.1", store, stripe);
    // processorsConfirmed is still false in owner.ts
    expect(out.status).toBe(legalReady() ? 200 : 503);
    expect(calls.checkout).toHaveLength(legalReady() ? 1 : 0);
  });
});

describe("webhook", () => {
  const SECRET = "whsec_test";
  const real = new Stripe("sk_test_x");
  const subscriptionEvent = (type: string, created: number, over: Record<string, unknown> = {}) =>
    JSON.stringify({
      id: `evt_${created}`,
      object: "event",
      type,
      created,
      data: {
        object: {
          id: "sub_1",
          object: "subscription",
          customer: "cus_1",
          status: "trialing",
          trial_end: 2_000_000_000,
          cancel_at_period_end: false,
          items: { data: [{ current_period_end: 2_000_000_000, price: { lookup_key: PRICE_KEYS.year } }] },
          ...over,
        },
      },
    });
  const send = (store: Store, payload: string, signWith = SECRET) =>
    handleStripeWebhook(payload, real.webhooks.generateTestHeaderString({ payload, secret: signWith }), { STRIPE_SECRET_KEY: "sk_test_x", STRIPE_WEBHOOK_SECRET: SECRET }, store, real);

  async function linked() {
    const store = memoryStore();
    await store.set("fk:cusmail:cus_1", "josh@example.com");
    return store;
  }

  it("rejects a body whose signature doesn't match", async () => {
    const store = await linked();
    const out = await send(store, subscriptionEvent("customer.subscription.created", 100), "whsec_someone_else");
    expect(out.status).toBe(400);
    expect(store.dump.has("fk:sub:josh@example.com")).toBe(false);
  });

  it("rejects a request with no signature", async () => {
    const store = await linked();
    const out = await handleStripeWebhook(subscriptionEvent("customer.subscription.created", 100), undefined, { STRIPE_SECRET_KEY: "sk", STRIPE_WEBHOOK_SECRET: SECRET }, store, real);
    expect(out.status).toBe(400);
  });

  // With flexible billing the customer portal sets cancel_at and leaves cancel_at_period_end false.
  it("shows a portal cancellation, which only sets cancel_at, as ending", async () => {
    const store = await linked();
    await send(store, subscriptionEvent("customer.subscription.updated", 100, { status: "active", cancel_at: 2_000_000_000 }));
    const token = await signedIn(store);
    const plan = await billing(store, undefined, { action: "plan", token });
    expect(plan.data).toMatchObject({ pro: true, cancelAtPeriodEnd: true, periodEnd: 2_000_000_000 });
  });

  it("unlocks Pro when a trial starts, and records when it ends", async () => {
    const store = await linked();
    expect((await send(store, subscriptionEvent("customer.subscription.created", 100))).status).toBe(200);
    const token = await signedIn(store);
    const plan = await billing(store, undefined, { action: "plan", token });
    expect(plan.data).toMatchObject({ pro: true, status: "trialing", trialEnd: 2_000_000_000, interval: "year", cancelAtPeriodEnd: false });
  });

  it("locks Pro again when the subscription is deleted", async () => {
    const store = await linked();
    await send(store, subscriptionEvent("customer.subscription.created", 100));
    await send(store, subscriptionEvent("customer.subscription.deleted", 200, { status: "canceled" }));
    const token = await signedIn(store);
    expect((await billing(store, undefined, { action: "plan", token })).data.pro).toBe(false);
  });

  it("keeps access to the end of the period when the person cancels", async () => {
    const store = await linked();
    await send(store, subscriptionEvent("customer.subscription.updated", 100, { status: "active", cancel_at_period_end: true }));
    const token = await signedIn(store);
    expect((await billing(store, undefined, { action: "plan", token })).data).toMatchObject({ pro: true, cancelAtPeriodEnd: true });
  });

  it("ignores an older event that arrives late", async () => {
    const store = await linked();
    await send(store, subscriptionEvent("customer.subscription.deleted", 200, { status: "canceled" }));
    await send(store, subscriptionEvent("customer.subscription.created", 100)); // older, delivered afterwards
    const token = await signedIn(store);
    expect((await billing(store, undefined, { action: "plan", token })).data.pro).toBe(false);
  });

  it("acknowledges events it doesn't use, and customers it doesn't know", async () => {
    const store = memoryStore();
    expect((await send(store, JSON.stringify({ id: "e", object: "event", type: "charge.succeeded", created: 1, data: { object: {} } }))).status).toBe(200);
    expect((await send(store, subscriptionEvent("customer.subscription.created", 100))).status).toBe(200);
    expect(store.dump.has("fk:sub:josh@example.com")).toBe(false);
  });
});

describe("deleting an account", () => {
  it("cancels a running subscription first, then removes the billing records", async () => {
    const store = memoryStore();
    const token = await signedIn(store);
    await store.set("fk:cus:josh@example.com", "cus_1");
    await store.set("fk:cusmail:cus_1", "josh@example.com");
    await store.set("fk:sub:josh@example.com", { status: "active", trialEnd: null, periodEnd: 9, cancelAtPeriodEnd: false, interval: "month", eventAt: 1 });
    const { stripe, calls } = fakeStripe();
    void token;
    await cancelForDeletedAccount(store, { STRIPE_SECRET_KEY: "sk_test_x" }, "josh@example.com", stripe);
    expect(calls.cancelled).toEqual(["sub_1"]);
    for (const key of ["fk:sub:josh@example.com", "fk:cus:josh@example.com", "fk:cusmail:cus_1"]) {
      expect(store.dump.has(key)).toBe(false);
    }
  });

  it("keeps the account when the subscription can't be cancelled", async () => {
    const store = memoryStore();
    const token = await signedIn(store);
    await store.set("fk:cus:josh@example.com", "cus_1");
    await store.set("fk:sub:josh@example.com", { status: "active", trialEnd: null, periodEnd: 9, cancelAtPeriodEnd: false, interval: "month", eventAt: 1 });
    // No Stripe key in the environment: the cancellation can't happen, so nothing is deleted.
    const out = await handleAccount(JSON.stringify({ action: "delete", token }), {}, "1.1.1.1", store);
    expect(out.status).toBe(502);
    expect(JSON.parse(out.body).error).toBe("billing_failed");
    expect(store.dump.has("fk:user:josh@example.com")).toBe(true);
  });

  it("deletes a free account as before", async () => {
    const store = memoryStore();
    const token = await signedIn(store);
    const out = await handleAccount(JSON.stringify({ action: "delete", token }), {}, "1.1.1.1", store);
    expect(out.status).toBe(200);
    expect(store.dump.has("fk:user:josh@example.com")).toBe(false);
  });
});
