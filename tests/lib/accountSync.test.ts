import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import Dexie from "dexie";
import type { Session } from "@/lib/types";
import { handleAccount } from "../../server/account";
import { memoryStore } from "../helpers/memoryStore";
import type { MailMessage, Mailer } from "../../server/mail";

/**
 * End to end: the real client sync code against the real server handler, with
 * fetch wired straight to it. "Two phones" are simulated by wiping the local
 * database in between, which is exactly what a fresh device looks like.
 */
let store = memoryStore();
/** Set by a test to turn confirmation emails on; undefined means no mail provider. */
let mailer: Mailer | undefined;

beforeEach(() => {
  store = memoryStore();
  mailer = undefined;
  localStorage.clear();
  vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
    const out = await handleAccount(init.body, {}, "1.1.1.1", store, mailer);
    return { ok: out.status < 400, status: out.status, json: async () => JSON.parse(out.body) };
  });
});

const opened: Dexie[] = [];
afterEach(async () => {
  for (const c of opened.splice(0)) c.close();
  await Dexie.delete("orato");
  localStorage.clear();
  vi.unstubAllGlobals();
});

async function freshDevice() {
  for (const c of opened.splice(0)) c.close();
  await Dexie.delete("orato");
  localStorage.clear();
  vi.resetModules();
  const dbMod = await import("@/lib/db");
  const account = await import("@/lib/account");
  // The same instance account.ts loads lazily (one module registry per device).
  const sync = await account.loadSync();
  opened.push(dbMod.db);
  await dbMod.db.open();
  return { ...dbMod, ...sync, ...account };
}

function take(startedAt: number, over: Partial<Session> = {}): Session {
  return {
    kind: "daily",
    refId: "imp-001",
    day: 1,
    lang: "en",
    dateISO: "2026-09-20",
    startedAt,
    durationSec: 60,
    transcript: `take ${startedAt}`,
    segments: [],
    metrics: {
      durationSec: 60, wordCount: 120, wpm: 120,
      fillers: { total: 0, perMin: 0, counts: {} },
      repetitions: { count: 0, examples: [] },
      pauses: { count: 0, longestMs: 0 },
      vocab: { unique: 90, ttr: 0.75, avgWordLen: 4.5 },
      paceScore: 100, fillerScore: 100, fluencyScore: 100,
    },
    ai: null,
    scores: {
      pace: 100, fillers: 100, fluency: 100, eloquence: null, structure: null, stylistic: null,
      comprehensiveness: null, logic: null, phrasing: null, professionalism: null, overall: 100,
    },
    report: null,
    promptTitle: "A prompt",
    promptText: "Say something.",
    ...over,
  };
}

describe("progress follows the email across devices", () => {
  it("a second device signing in with the same email gets the first device's history", async () => {
    const phone = await freshDevice();
    await phone.saveSession(take(1000));
    await phone.saveSession(take(2000));
    await phone.setTipChecked(0, true, "2026-09-20");
    const created = await phone.signIn("josh@example.com", "correct horse", "en");
    expect(created.created).toBe(true);

    const laptop = await freshDevice();
    expect(await laptop.db.sessions.count()).toBe(0);
    const again = await laptop.signIn("JOSH@example.com", "correct horse", "en");
    expect(again.created).toBe(false);

    const got = await laptop.allSessions();
    expect(got.map((s) => s.transcript)).toEqual(["take 1000", "take 2000"]);
    expect(await laptop.checkedTipsFor("2026-09-20")).toEqual([0]);
    expect((await laptop.getProgressState()).cumulativeXp).toBeGreaterThan(0);
  });

  it("merges instead of overwriting when both devices have takes", async () => {
    const a = await freshDevice();
    await a.saveSession(take(1000));
    await a.signIn("a@b.co", "password1", "en");

    const b = await freshDevice();
    await b.saveSession(take(5000));
    await b.signIn("a@b.co", "password1", "en");
    expect((await b.allSessions()).map((s) => s.startedAt)).toEqual([1000, 5000]);

    // Syncing the same thing again changes nothing (no duplicates).
    await b.syncNow();
    expect(await b.db.sessions.count()).toBe(2);
  });

  it("an untick on one device reaches the other", async () => {
    const a = await freshDevice();
    await a.setTipChecked(1, true, "2026-09-20");
    await a.signIn("a@b.co", "password1", "en");
    await a.setTipChecked(1, false, "2026-09-20");
    await a.syncNow();

    const b = await freshDevice();
    await b.signIn("a@b.co", "password1", "en");
    expect(await b.checkedTipsFor("2026-09-20")).toEqual([]);
  });

  it("a wrong password leaves the device signed out with its data intact", async () => {
    const a = await freshDevice();
    await a.signIn("a@b.co", "password1", "en");
    const b = await freshDevice();
    await b.saveSession(take(42));
    await expect(b.signIn("a@b.co", "wrong-password", "en")).rejects.toMatchObject({ code: "wrong_password" });
    expect(localStorage.getItem("fakundiae.account")).toBeNull();
    expect(await b.db.sessions.count()).toBe(1);
  });
});

const linkToken = (m: MailMessage) => new URL(m.text.match(/https?:\/\/\S+/)![0]).searchParams.get("token")!;

describe("confirmation and password reset on real devices", () => {
  it("a new account syncs only after the emailed link is used", async () => {
    const sent: MailMessage[] = [];
    mailer = async (m) => void sent.push(m);

    const phone = await freshDevice();
    await phone.saveSession(take(1000));
    const out = await phone.signIn("a@b.co", "password1", "en");
    expect(out).toMatchObject({ created: true, verified: false, mailSent: true });
    expect(await phone.syncNow()).toBe(false);
    expect(store.dump.get("fk:sess:a@b.co")).toBeUndefined(); // nothing uploaded yet
    expect(await phone.refreshVerification()).toBe(false);

    await phone.confirmEmail(linkToken(sent[0]));
    await vi.waitFor(() => expect(store.dump.get("fk:ver:a@b.co")).toBeTruthy());
    expect(JSON.parse(localStorage.getItem("fakundiae.account")!).verified).toBe(true);
  });

  it("a forgotten password can be reset on a new device, which then gets the history", async () => {
    const sent: MailMessage[] = [];
    mailer = async (m) => void sent.push(m);

    const phone = await freshDevice();
    await phone.saveSession(take(1000));
    await phone.signIn("a@b.co", "password1", "en");
    await phone.confirmEmail(linkToken(sent[0]));
    await vi.waitFor(() => expect(store.dump.get("fk:ver:a@b.co")).toBeTruthy());

    const laptop = await freshDevice();
    await laptop.forgotPassword("a@b.co", "de");
    const reset = sent.at(-1)!;
    expect(reset.subject).toMatch(/zurück/i);
    expect(await laptop.resetPassword(linkToken(reset), "a-new-password", "de")).toEqual({ signedIn: true });
    await vi.waitFor(async () => expect(await laptop.db.sessions.count()).toBe(1));

    // The old password no longer works.
    const other = await freshDevice();
    await expect(other.signIn("a@b.co", "password1", "en")).rejects.toMatchObject({ code: "wrong_password" });
  });
});
