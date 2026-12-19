import { describe, it, expect } from "vitest";
import Stripe from "stripe";
import { handleAccount } from "../../server/account";
import { handleBilling, handleStripeWebhook, billingEnabled, type StripeLike } from "../../server/billing";
import { memoryStore } from "../helpers/memoryStore";

const ENV = {
  STRIPE_SECRET_KEY: "sk_test_123",
  STRIPE_PRICE_ID_MONTHLY: "price_month",
  STRIPE_PRICE_ID_YEARLY: "price_year",
  STRIPE_WEBHOOK_SECRET: "whsec_test",
  APP_URL: "https://example.test",
};

/** A signed-in, confirmed account; returns its token. */
async function signedIn(store: ReturnType<typeof memoryStore>, email = "josh@example.com") {
  const out = await handleAccount(JSON.stringify({ action: "signin", email, password: "correct horse" }), {}, "1.1.1.1", store);
  const { token } = JSON.parse(out.body);
  // A new account has to confirm its email first; do what the emailed link does.
  const user = store.dump.get(`fk:user:${email}`) as Record<string, unknown>;
  store.dump.set(`fk:user:${email}`, { ...user, verified: true });
  return token as string;
}

function fakeStripe() {
  const calls = { checkout: [] as unknown[], portal: [] as unknown[] };
  const stripe: StripeLike = {
    checkout: { sessions: { async create(p) { calls.checkout.push(p); return { url: "https://checkout.test/s" }; } } },
    billingPortal: { sessions: { async create(p) { calls.portal.push(p); return { url: "https://portal.test/p" }; } } },
    webhooks: {
      constructEvent(payload, header) {
        if (header !== "good") throw new Error("bad signature");
        return JSON.parse(payload);
      },
    },
  };
  return { stripe, calls };
}

const bill = async (store: ReturnType<typeof memoryStore>, body: unknown, stripe?: StripeLike, env = ENV) => {
  const out = await handleBilling(JSON.stringify(body), env, "1.1.1.1", store, stripe);
  return { status: out.status, data: JSON.parse(out.body) };
};

const hook = (store: ReturnType<typeof memoryStore>, stripe: StripeLike, event: unknown, sig = "good") =>
  handleStripeWebhook(JSON.stringify(event), sig, ENV, store, stripe);

const subEvent = (type: string, created: number, sub: Record<string, unknown>) => ({
  id: `evt_${created}`,
  type,
  created,
  data: { object: { id: "sub_1", customer: "cus_1", metadata: { email: "josh@example.com" }, ...sub } },
});

describe("billing is off until Stripe is fully configured", () => {
  it("needs all four settings", () => {
    expect(billingEnabled(ENV)).toBe(true);
    for (const key of ["STRIPE_SECRET_KEY", "STRIPE_PRICE_ID_MONTHLY", "STRIPE_PRICE_ID_YEARLY", "STRIPE_WEBHOOK_SECRET"] as const) {
      expect(billingEnabled({ ...ENV, [key]: undefined }), key).toBe(false);
    }
  });

  it("tells the app there is no paywall, and refuses to sell", async () => {
    const store = memoryStore();
    const token = await signedIn(store);
    const status = await bill(store, { action: "status", token }, undefined, {} as typeof ENV);
    expect(status.data).toEqual({ enabled: false });
    const co = await bill(store, { action: "checkout", token, plan: "monthly" }, undefined, {} as typeof ENV);
    expect(co.status).toBe(503);
  });
});

describe("status", () => {
  it("needs a signed-in, confirmed account", async () => {
    const store = memoryStore();
    expect((await bill(store, { action: "status", token: "x".repeat(64) })).status).toBe(401);
    const out = await handleAccount(JSON.stringify({ action: "signin", email: "a@b.co", password: "correct horse" }), {}, "1.1.1.1", store);
    const { token } = JSON.parse(out.body);
    store.dump.set("fk:user:a@b.co", { ...(store.dump.get("fk:user:a@b.co") as object), verified: false });
    expect((await bill(store, { action: "status", token })).status).toBe(403);
  });

  it("is free by default, and may still offer the trial", async () => {
    const store = memoryStore();
    const token = await signedIn(store);
    const { data } = await bill(store, { action: "status", token });
    expect(data).toMatchObject({ enabled: true, pro: false, canTrial: true });
  });
});

describe("checkout", () => {
  it("opens a subscription with a 7-day trial for the chosen plan", async () => {
    const store = memoryStore();
    const token = await signedIn(store);
    const { stripe, calls } = fakeStripe();
    const { status, data } = await bill(store, { action: "checkout", token, plan: "yearly", lang: "de" }, stripe);
    expect(status).toBe(200);
    expect(data.url).toBe("https://checkout.test/s");
    expect(calls.checkout[0]).toMatchObject({
      mode: "subscription",
      line_items: [{ price: "price_year", quantity: 1 }],
      customer_email: "josh@example.com",
      client_reference_id: "josh@example.com",
      locale: "de",
      subscription_data: { trial_period_days: 7, metadata: { email: "josh@example.com" } },
      success_url: "https://example.test/app/?checkout=success",
    });
  });

  it("takes the price from the plan name, never from the browser", async () => {
    const store = memoryStore();
    const token = await signedIn(store);
    const { stripe, calls } = fakeStripe();
    await bill(store, { action: "checkout", token, plan: "monthly", price: "price_cheap" }, stripe);
    expect(calls.checkout[0]).toMatchObject({ line_items: [{ price: "price_month" }] });
    expect((await bill(store, { action: "checkout", token, plan: "free" }, stripe)).status).toBe(400);
  });

  it("does not sell Pro twice, and gives no second free trial", async () => {
    const store = memoryStore();
    const token = await signedIn(store);
    const { stripe, calls } = fakeStripe();
    await hook(store, stripe, subEvent("customer.subscription.created", 100, { status: "trialing", trial_end: 999, items: { data: [{ price: { id: "price_month" } }] } }));
    expect((await bill(store, { action: "checkout", token, plan: "monthly" }, stripe)).status).toBe(409);

    await hook(store, stripe, subEvent("customer.subscription.deleted", 200, { status: "canceled" }));
    const again = await bill(store, { action: "checkout", token, plan: "monthly" }, stripe);
    expect(again.status).toBe(200);
    expect(calls.checkout[0]).toMatchObject({ customer: "cus_1", subscription_data: { metadata: { email: "josh@example.com" } } });
    expect((calls.checkout[0] as { subscription_data: object }).subscription_data).not.toHaveProperty("trial_period_days");
  });

  it("limits how many links one account can ask for", async () => {
    const store = memoryStore();
    const token = await signedIn(store);
    const { stripe } = fakeStripe();
    let last = 200;
    for (let i = 0; i < 25; i++) last = (await bill(store, { action: "checkout", token, plan: "monthly" }, stripe)).status;
    expect(last).toBe(429);
  });
});

describe("webhook", () => {
  it("rejects anything Stripe did not sign", async () => {
    const store = memoryStore();
    const { stripe } = fakeStripe();
    const out = await hook(store, stripe, subEvent("customer.subscription.created", 1, { status: "active" }), "forged");
    expect(out.status).toBe(400);
    expect([...store.dump.keys()].filter((k) => k.startsWith("fk:sub:"))).toEqual([]);
  });

  it("verifies real Stripe signatures with the real library", async () => {
    const store = memoryStore();
    const payload = JSON.stringify(subEvent("customer.subscription.created", 5, { status: "active", items: { data: [{ price: { id: "price_year" } }] } }));
    const header = Stripe.webhooks.generateTestHeaderString({ payload, secret: ENV.STRIPE_WEBHOOK_SECRET });
    expect((await handleStripeWebhook(payload, header, ENV, store)).status).toBe(200);
    expect(store.dump.get("fk:sub:josh@example.com")).toMatchObject({ status: "active", plan: "yearly" });
    // The same signature on a changed body (someone upgrading themselves) must fail.
    const forged = payload.replace('"status":"active"', '"status":"trialing"');
    expect(forged).not.toBe(payload);
    expect((await handleStripeWebhook(forged, header, ENV, memoryStore())).status).toBe(400);
  });

  it("turns Pro on for a trial and off when the subscription ends", async () => {
    const store = memoryStore();
    const token = await signedIn(store);
    const { stripe } = fakeStripe();
    await hook(store, stripe, subEvent("customer.subscription.created", 100, {
      status: "trialing", trial_end: 1_800_000_000, cancel_at_period_end: false,
      items: { data: [{ price: { id: "price_month" }, current_period_end: 1_800_000_000 }] },
    }));
    let { data } = await bill(store, { action: "status", token });
    expect(data).toMatchObject({ pro: true, status: "trialing", plan: "monthly", trialEnd: 1_800_000_000_000, canTrial: false });

    await hook(store, stripe, subEvent("customer.subscription.deleted", 300, { status: "canceled" }));
    ({ data } = await bill(store, { action: "status", token }));
    expect(data).toMatchObject({ pro: false, status: "canceled" });
  });

  it("ignores an older event that arrives late", async () => {
    const store = memoryStore();
    const { stripe } = fakeStripe();
    await hook(store, stripe, subEvent("customer.subscription.deleted", 500, { status: "canceled" }));
    await hook(store, stripe, subEvent("customer.subscription.updated", 400, { status: "active" }));
    expect(store.dump.get("fk:sub:josh@example.com")).toMatchObject({ status: "canceled" });
  });

  it("finds the account from the customer when the subscription carries no email", async () => {
    const store = memoryStore();
    const { stripe } = fakeStripe();
    await hook(store, stripe, { id: "e1", type: "checkout.session.completed", created: 50, data: { object: { customer: "cus_9", subscription: "sub_9", client_reference_id: "Josh@Example.com" } } });
    expect(store.dump.get("fk:sub:josh@example.com")).toMatchObject({ customerId: "cus_9", status: "incomplete" });
    await hook(store, stripe, { id: "e2", type: "customer.subscription.updated", created: 60, data: { object: { id: "sub_9", customer: "cus_9", status: "active" } } });
    expect(store.dump.get("fk:sub:josh@example.com")).toMatchObject({ status: "active" });
  });

  it("keeps access while a card is being retried (past_due)", async () => {
    const store = memoryStore();
    const token = await signedIn(store);
    const { stripe } = fakeStripe();
    await hook(store, stripe, subEvent("customer.subscription.updated", 10, { status: "past_due" }));
    expect((await bill(store, { action: "status", token })).data.pro).toBe(true);
  });
});

describe("portal and account deletion", () => {
  it("opens the customer portal only for someone who has bought", async () => {
    const store = memoryStore();
    const token = await signedIn(store);
    const { stripe, calls } = fakeStripe();
    expect((await bill(store, { action: "portal", token }, stripe)).status).toBe(404);
    await hook(store, stripe, subEvent("customer.subscription.created", 1, { status: "active" }));
    const out = await bill(store, { action: "portal", token }, stripe);
    expect(out.data.url).toBe("https://portal.test/p");
    expect(calls.portal[0]).toMatchObject({ customer: "cus_1", return_url: "https://example.test/app/settings" });
  });

  it("will not delete an account that still has a running subscription", async () => {
    const store = memoryStore();
    const token = await signedIn(store);
    const { stripe } = fakeStripe();
    await hook(store, stripe, subEvent("customer.subscription.created", 1, { status: "active" }));
    const blocked = await handleAccount(JSON.stringify({ action: "delete", token }), {}, "1.1.1.1", store);
    expect(blocked.status).toBe(409);
    expect(JSON.parse(blocked.body).error).toBe("subscription_active");

    await hook(store, stripe, subEvent("customer.subscription.deleted", 2, { status: "canceled" }));
    expect((await handleAccount(JSON.stringify({ action: "delete", token }), {}, "1.1.1.1", store)).status).toBe(200);
  });
});
