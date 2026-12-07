import { describe, it, expect } from "vitest";
import { diffManifests, handleAccount, mergeMisc, emptyMisc, normalizeEmail } from "../../server/account";
import { memoryStore } from "../helpers/memoryStore";

const call = async (store: ReturnType<typeof memoryStore>, body: unknown, ip = "1.1.1.1") => {
  const out = await handleAccount(JSON.stringify(body), {}, ip, store);
  return { status: out.status, data: JSON.parse(out.body) };
};

describe("account sign-in", () => {
  it("creates an account for a new email, then signs in with the same password", async () => {
    const store = memoryStore();
    const first = await call(store, { action: "signin", email: " Josh@Example.com ", password: "correct horse" });
    expect(first.status).toBe(200);
    expect(first.data).toMatchObject({ email: "josh@example.com", created: true });
    expect(typeof first.data.token).toBe("string");

    const again = await call(store, { action: "signin", email: "josh@example.com", password: "correct horse" });
    expect(again.status).toBe(200);
    expect(again.data.created).toBe(false);
  });

  it("never stores the password itself", async () => {
    const store = memoryStore();
    await call(store, { action: "signin", email: "a@b.co", password: "supersecret" });
    expect(JSON.stringify([...store.dump.entries()])).not.toContain("supersecret");
  });

  it("rejects a wrong password, and locks out after repeated failures", async () => {
    const store = memoryStore();
    await call(store, { action: "signin", email: "a@b.co", password: "supersecret" });
    const wrong = await call(store, { action: "signin", email: "a@b.co", password: "not-the-one" });
    expect(wrong.status).toBe(401);
    expect(wrong.data.error).toBe("wrong_password");
    for (let i = 0; i < 10; i++) await call(store, { action: "signin", email: "a@b.co", password: "not-the-one" });
    const locked = await call(store, { action: "signin", email: "a@b.co", password: "supersecret" });
    expect(locked.status).toBe(429);
  });

  it("validates email and password length", async () => {
    const store = memoryStore();
    expect((await call(store, { action: "signin", email: "nope", password: "12345678" })).data.error).toBe("bad_email");
    expect((await call(store, { action: "signin", email: "a@b.co", password: "short" })).data.error).toBe("bad_password");
    expect(normalizeEmail("A@B.CO")).toBe("a@b.co");
  });

  it("refuses sync with a bad token", async () => {
    const store = memoryStore();
    const r = await call(store, { action: "sync", token: "x".repeat(64), manifest: {} });
    expect(r.status).toBe(401);
  });
});

describe("account sync", () => {
  it("uploads what the server lacks and never downgrades an analysed take", async () => {
    const store = memoryStore();
    const { token } = (await call(store, { action: "signin", email: "a@b.co", password: "supersecret" })).data;

    const s1 = await call(store, { action: "sync", token, manifest: { "100": 2 }, misc: emptyMisc() });
    expect(s1.data.wanted).toEqual(["100"]);
    await call(store, { action: "upload", token, sessions: [{ startedAt: 100, id: 7, report: { x: 1 }, transcript: "hi" }] });

    // A stale, un-analysed copy from another phone must not replace it.
    await call(store, { action: "upload", token, sessions: [{ startedAt: 100, report: null, transcript: "old" }] });

    const s2 = await call(store, { action: "sync", token, manifest: {}, misc: emptyMisc() });
    expect(s2.data.sessions).toHaveLength(1);
    expect(s2.data.sessions[0]).toMatchObject({ startedAt: 100, transcript: "hi" });
    expect(s2.data.sessions[0].id).toBeUndefined();
  });

  it("delete removes the account and its data", async () => {
    const store = memoryStore();
    const { token } = (await call(store, { action: "signin", email: "a@b.co", password: "supersecret" })).data;
    await call(store, { action: "upload", token, sessions: [{ startedAt: 1, report: null }] });
    expect((await call(store, { action: "delete", token })).status).toBe(200);
    expect([...store.dump.keys()].filter((k) => k.includes("a@b.co"))).toEqual([]);
  });
});

describe("merge rules", () => {
  it("diffs manifests both ways", () => {
    expect(diffManifests({ a: 1, b: 2 }, { b: 1, c: 0 })).toEqual({ download: ["c"], upload: ["a", "b"] });
  });

  it("later tick/untick wins; first word wins; latest scenario wins", () => {
    const a = {
      tips: { "d|0": { dateISO: "d", on: true, at: 1 } },
      words: { d: { wordIndex: 3, pickedAt: 1 } },
      scenarios: { d: { scenarioId: "x", pickedAt: 1 } },
    };
    const b = {
      tips: { "d|0": { dateISO: "d", on: false, at: 2 } },
      words: { d: { wordIndex: 9, pickedAt: 2 } },
      scenarios: { d: { scenarioId: "y", pickedAt: 2 } },
    };
    const m = mergeMisc(a, b);
    expect(m.tips["d|0"].on).toBe(false);
    expect(m.words.d.wordIndex).toBe(3);
    expect(m.scenarios.d.scenarioId).toBe("y");
  });
});

/* ————— Email confirmation and password reset ————— */

import type { MailMessage } from "../../server/mail";

function mailbox() {
  const sent: MailMessage[] = [];
  const mailer = async (m: MailMessage) => void sent.push(m);
  const post = async (store: ReturnType<typeof memoryStore>, body: unknown, ip = "1.1.1.1") => {
    const out = await handleAccount(JSON.stringify(body), { APP_URL: "https://app.test" }, ip, store, mailer);
    return { status: out.status, data: JSON.parse(out.body) };
  };
  /** The token inside the link of the most recent email. */
  const lastToken = () => new URL(sent.at(-1)!.text.match(/https?:\/\/\S+/)![0]).searchParams.get("token")!;
  return { sent, post, lastToken };
}

describe("email confirmation", () => {
  it("a new account is unconfirmed: it signs in but cannot sync until the link is used", async () => {
    const store = memoryStore();
    const { sent, post, lastToken } = mailbox();
    const r = await post(store, { action: "signin", email: "n@x.co", password: "password1", lang: "de" });
    expect(r.data).toMatchObject({ created: true, verified: false, mailSent: true });
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe("n@x.co");
    expect(sent[0].subject).toMatch(/bestätige/i); // German, as requested
    expect(sent[0].text).toContain("https://app.test/confirm?token=");

    expect((await post(store, { action: "sync", token: r.data.token, manifest: {} })).data.error).toBe("unverified");
    expect((await post(store, { action: "upload", token: r.data.token, sessions: [] })).data.error).toBe("unverified");
    expect((await post(store, { action: "status", token: r.data.token })).data.verified).toBe(false);

    expect((await post(store, { action: "verify", token: lastToken() })).status).toBe(200);
    expect((await post(store, { action: "status", token: r.data.token })).data.verified).toBe(true);
    expect((await post(store, { action: "sync", token: r.data.token, manifest: {} })).status).toBe(200);
    // Opening the same link again is harmless.
    expect((await post(store, { action: "verify", token: lastToken() })).status).toBe(200);
  });

  it("resend sends a fresh link; a bad link is refused", async () => {
    const store = memoryStore();
    const { sent, post } = mailbox();
    const r = await post(store, { action: "signin", email: "n@x.co", password: "password1" });
    expect((await post(store, { action: "resend", token: r.data.token })).status).toBe(200);
    expect(sent).toHaveLength(2);
    expect((await post(store, { action: "verify", token: "f".repeat(64) })).data.error).toBe("bad_token");
  });

  it("accounts created before confirmation existed keep working", async () => {
    const store = memoryStore();
    const old = await call(store, { action: "signin", email: "old@x.co", password: "password1" }); // no mailer: confirmed at once
    expect(old.data.verified).toBe(true);
    const { post } = mailbox();
    const again = await post(store, { action: "signin", email: "old@x.co", password: "password1" });
    expect(again.data.verified).toBe(true);
    expect((await post(store, { action: "sync", token: again.data.token, manifest: {} })).status).toBe(200);
  });
});

describe("password reset", () => {
  async function account() {
    const store = memoryStore();
    const box = mailbox();
    const first = await box.post(store, { action: "signin", email: "r@x.co", password: "old-password" });
    await box.post(store, { action: "verify", token: box.lastToken() });
    return { store, ...box, firstToken: first.data.token as string };
  }

  it("emails a one-time link, sets the new password, signs in, and voids older sign-ins", async () => {
    const { store, sent, post, lastToken, firstToken } = await account();
    sent.length = 0;
    expect((await post(store, { action: "forgot", email: "R@x.co", lang: "en" })).data).toEqual({ ok: true });
    expect(sent).toHaveLength(1);
    expect(sent[0].text).toContain("https://app.test/reset?token=");
    const link = lastToken();

    const done = await post(store, { action: "reset", token: link, password: "brand-new-pass" });
    expect(done.status).toBe(200);
    expect(done.data.email).toBe("r@x.co");
    expect(sent.at(-1)!.subject).toMatch(/changed/i); // the "password changed" notice

    // The link is single-use.
    expect((await post(store, { action: "reset", token: link, password: "another-pass1" })).data.error).toBe("bad_token");
    // New password works, old one doesn't, the old device's token is dead, the new one is alive.
    expect((await post(store, { action: "signin", email: "r@x.co", password: "brand-new-pass" })).status).toBe(200);
    expect((await post(store, { action: "signin", email: "r@x.co", password: "old-password" })).status).toBe(401);
    expect((await post(store, { action: "sync", token: firstToken, manifest: {} })).data.error).toBe("signed_out");
    expect((await post(store, { action: "sync", token: done.data.token, manifest: {} })).status).toBe(200);
  });

  it("answers the same for an address with no account, and sends nothing", async () => {
    const { store, sent, post } = await account();
    sent.length = 0;
    expect((await post(store, { action: "forgot", email: "nobody@x.co" })).data).toEqual({ ok: true });
    expect(sent).toHaveLength(0);
  });

  it("resetting also confirms an unconfirmed account and clears a lockout", async () => {
    const store = memoryStore();
    const { post, lastToken } = mailbox();
    await post(store, { action: "signin", email: "u@x.co", password: "password1" }); // never confirmed
    for (let i = 0; i < 10; i++) await post(store, { action: "signin", email: "u@x.co", password: "wrong-wrong" });
    expect((await post(store, { action: "signin", email: "u@x.co", password: "password1" })).status).toBe(429);
    await post(store, { action: "forgot", email: "u@x.co" });
    const done = await post(store, { action: "reset", token: lastToken(), password: "password2" });
    expect((await post(store, { action: "status", token: done.data.token })).data.verified).toBe(true);
    // From another IP: the lockout by address is gone (the one for the first IP rightly stays).
    expect((await post(store, { action: "signin", email: "u@x.co", password: "password2" }, "2.2.2.2")).status).toBe(200);
  });

  it("rejects short passwords and limits how many emails one address can trigger", async () => {
    const { store, post, lastToken } = await account();
    await post(store, { action: "forgot", email: "r@x.co" });
    expect((await post(store, { action: "reset", token: lastToken(), password: "short" })).data.error).toBe("bad_password");
    let last = 200;
    for (let i = 0; i < 6; i++) last = (await post(store, { action: "forgot", email: "r@x.co" })).status;
    expect(last).toBe(429);
  });

  it("says unavailable when no mail provider is configured", async () => {
    const store = memoryStore();
    expect((await call(store, { action: "forgot", email: "a@b.co" })).status).toBe(503);
  });
});

describe("lookup (decides log in vs create account)", () => {
  it("says whether an email has an account, and is limited per IP", async () => {
    const store = memoryStore();
    await call(store, { action: "signin", email: "here@x.co", password: "password1" });
    expect((await call(store, { action: "lookup", email: "HERE@x.co" })).data).toEqual({ exists: true });
    expect((await call(store, { action: "lookup", email: "new@x.co" })).data).toEqual({ exists: false });
    expect((await call(store, { action: "lookup", email: "nope" })).data.error).toBe("bad_email");
    let last = 200;
    for (let i = 0; i < 45; i++) last = (await call(store, { action: "lookup", email: "new@x.co" })).status;
    expect(last).toBe(429);
  });
});
