import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import Dexie from "dexie";
import type { Session } from "@/lib/types";
import { handleAccount } from "../../server/account";
import { memoryStore } from "../helpers/memoryStore";

/**
 * End to end: the real client sync code against the real server handler, with
 * fetch wired straight to it. "Two phones" are simulated by wiping the local
 * database in between, which is exactly what a fresh device looks like.
 */
let store = memoryStore();

beforeEach(() => {
  store = memoryStore();
  localStorage.clear();
  vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
    const out = await handleAccount(init.body, {}, "1.1.1.1", store);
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
  opened.push(dbMod.db);
  await dbMod.db.open();
  return { ...dbMod, ...account };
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
    const created = await phone.signIn("josh@example.com", "correct horse");
    expect(created.created).toBe(true);

    const laptop = await freshDevice();
    expect(await laptop.db.sessions.count()).toBe(0);
    const again = await laptop.signIn("JOSH@example.com", "correct horse");
    expect(again.created).toBe(false);

    const got = await laptop.allSessions();
    expect(got.map((s) => s.transcript)).toEqual(["take 1000", "take 2000"]);
    expect(await laptop.checkedTipsFor("2026-09-20")).toEqual([0]);
    expect((await laptop.getProgressState()).cumulativeXp).toBeGreaterThan(0);
  });

  it("merges instead of overwriting when both devices have takes", async () => {
    const a = await freshDevice();
    await a.saveSession(take(1000));
    await a.signIn("a@b.co", "password1");

    const b = await freshDevice();
    await b.saveSession(take(5000));
    await b.signIn("a@b.co", "password1");
    expect((await b.allSessions()).map((s) => s.startedAt)).toEqual([1000, 5000]);

    // Syncing the same thing again changes nothing (no duplicates).
    await b.syncNow();
    expect(await b.db.sessions.count()).toBe(2);
  });

  it("an untick on one device reaches the other", async () => {
    const a = await freshDevice();
    await a.setTipChecked(1, true, "2026-09-20");
    await a.signIn("a@b.co", "password1");
    await a.setTipChecked(1, false, "2026-09-20");
    await a.syncNow();

    const b = await freshDevice();
    await b.signIn("a@b.co", "password1");
    expect(await b.checkedTipsFor("2026-09-20")).toEqual([]);
  });

  it("a wrong password leaves the device signed out with its data intact", async () => {
    const a = await freshDevice();
    await a.signIn("a@b.co", "password1");
    const b = await freshDevice();
    await b.saveSession(take(42));
    await expect(b.signIn("a@b.co", "wrong-password")).rejects.toMatchObject({ code: "wrong_password" });
    expect(localStorage.getItem("fakundiae.account")).toBeNull();
    expect(await b.db.sessions.count()).toBe(1);
  });
});
