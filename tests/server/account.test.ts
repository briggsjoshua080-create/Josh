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
