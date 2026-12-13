import { db, recomputeProgress, resetAllData } from "./db";
import { onLocalChange, tipRemovals } from "./changes";
import { AccountError, call, getSnapshot, setSnapshot, writeAccount } from "./account";
import type { Session } from "./types";

/**
 * Progress sync and sign-out: everything about the account that touches the
 * local database. Split from account.ts so the signed-out pages don't download
 * db.ts and the lesson data; account.ts loads this with import() (loadSync).
 */

const SYNC_DEBOUNCE_MS = 1500;
/** Matches MAX_UPLOAD_SESSIONS on the server. */
const UPLOAD_BATCH = 40;

/**
 * The rest of signOut() (account.ts) for a confirmed account: upload the
 * latest changes, then remove this person's progress from the device. Refuses
 * (throws) if the upload fails, unless `force` is set.
 */
export async function signOutConfirmed(force: boolean): Promise<void> {
  const account = getSnapshot().account;
  if (!account) return;
  if (!force) {
    const ok = await syncNow();
    if (!ok) throw new AccountError("unsynced");
  }
  try {
    await call({ action: "signout", token: account.token });
  } catch {
    /* the token expires on its own; signing out locally is what matters */
  }
  await resetAllData(); // also clears fakundiae.account
  writeAccount(null);
}

interface Misc {
  tips: Record<string, { dateISO: string; on: boolean; at: number }>;
  words: Record<string, { wordIndex: number; pickedAt: number }>;
  scenarios: Record<string, { scenarioId: string; pickedAt: number }>;
}

/** Mirrors sessionVersion in server/account.ts. */
export function sessionVersion(s: Pick<Session, "report" | "progress">): number {
  if (s.report) return 2;
  if (s.progress && s.progress.xpPending === false) return 1;
  return 0;
}

async function localMisc(): Promise<Misc> {
  const [tips, words, scenarios] = await Promise.all([
    db.tipChecks.toArray(),
    db.dailyPicks.toArray(),
    db.dailyScenarioPicks.toArray(),
  ]);
  const misc: Misc = { tips: {}, words: {}, scenarios: {} };
  for (const t of tips) misc.tips[t.id] = { dateISO: t.dateISO, on: true, at: t.checkedAt };
  for (const [id, r] of Object.entries(tipRemovals())) {
    const cur = misc.tips[id];
    if (!cur || r.at > cur.at) misc.tips[id] = { dateISO: r.dateISO, on: false, at: r.at };
  }
  for (const w of words) misc.words[w.dateISO] = { wordIndex: w.wordIndex, pickedAt: w.pickedAt };
  for (const s of scenarios) misc.scenarios[s.dateISO] = { scenarioId: s.scenarioId, pickedAt: s.pickedAt };
  return misc;
}

/** Bring the device in line with the merged records the server sent back. */
async function applyMisc(misc: Misc): Promise<void> {
  await db.transaction("rw", db.tipChecks, db.dailyPicks, db.dailyScenarioPicks, async () => {
    for (const [id, t] of Object.entries(misc.tips ?? {})) {
      if (t.on) await db.tipChecks.put({ id, dateISO: t.dateISO, checkedAt: t.at });
      else await db.tipChecks.delete(id);
    }
    for (const [dateISO, w] of Object.entries(misc.words ?? {})) {
      const cur = await db.dailyPicks.get(dateISO);
      if (!cur || cur.wordIndex !== w.wordIndex || cur.pickedAt !== w.pickedAt) {
        await db.dailyPicks.put({ dateISO, wordIndex: w.wordIndex, pickedAt: w.pickedAt });
      }
    }
    for (const [dateISO, s] of Object.entries(misc.scenarios ?? {})) {
      const cur = await db.dailyScenarioPicks.get(dateISO);
      if (!cur || cur.scenarioId !== s.scenarioId || cur.pickedAt !== s.pickedAt) {
        await db.dailyScenarioPicks.put({ dateISO, scenarioId: s.scenarioId, pickedAt: s.pickedAt });
      }
    }
  });
}

/** Store takes from another device, or a more complete copy of one this device has. */
async function applySessions(incoming: Session[]): Promise<void> {
  await db.transaction("rw", db.sessions, async () => {
    for (const raw of incoming) {
      if (!raw || typeof raw.startedAt !== "number") continue;
      const { id: _ignored, ...s } = raw;
      void _ignored;
      const local = await db.sessions.where("startedAt").equals(s.startedAt).first();
      if (!local) {
        await db.sessions.add(s);
      } else if (sessionVersion(s) > sessionVersion(local)) {
        await db.sessions.put({ ...s, id: local.id });
      }
    }
  });
}

let inFlight: Promise<boolean> | null = null;
let again = false;

/**
 * One full sync. Safe to call any time; overlapping calls are folded into one
 * follow-up run. Resolves true when the device and the account now match.
 */
export function syncNow(): Promise<boolean> {
  if (!getSnapshot().account?.verified) return Promise.resolve(false);
  if (inFlight) {
    again = true;
    return inFlight;
  }
  inFlight = (async () => {
    let ok = false;
    try {
      do {
        again = false;
        ok = await runSync();
      } while (again && getSnapshot().account);
    } finally {
      inFlight = null;
    }
    return ok;
  })();
  return inFlight;
}

async function runSync(): Promise<boolean> {
  const account = getSnapshot().account;
  if (!account) return false;
  setSnapshot({ sync: "syncing" });
  try {
    let more = true;
    // Downloads arrive in batches; keep asking while the server says there's more.
    for (let round = 0; more && round < 50; round++) {
      const all = await db.sessions.toArray();
      const manifest: Record<string, number> = {};
      for (const s of all) manifest[String(s.startedAt)] = sessionVersion(s);

      const res = await call<{ misc: Misc; sessions: Session[]; wanted: string[]; more: boolean }>({
        action: "sync",
        token: account.token,
        manifest,
        misc: await localMisc(),
      });
      await applyMisc(res.misc);
      await applySessions(res.sessions);

      const byKey = new Map(all.map((s) => [String(s.startedAt), s]));
      const toUpload = res.wanted.map((k) => byKey.get(k)).filter((s): s is Session => !!s);
      for (let i = 0; i < toUpload.length; i += UPLOAD_BATCH) {
        await call({ action: "upload", token: account.token, sessions: toUpload.slice(i, i + UPLOAD_BATCH) });
      }
      more = res.more;
    }
    // Tips and picks may have changed too; recomputing is cheap and idempotent.
    await recomputeProgress();
    setSnapshot({ sync: "idle", lastSyncedAt: Date.now() });
    return true;
  } catch (err) {
    if (err instanceof AccountError && err.code === "unverified") {
      // Confirmation was lost (or never happened): wait for the emailed link.
      writeAccount({ ...account, verified: false });
      setSnapshot({ sync: "idle" });
      return false;
    }
    if (err instanceof AccountError && err.code === "signed_out") {
      // The token expired or the account was deleted elsewhere. Keep the
      // device's data; the person just has to sign in again.
      writeAccount(null);
    }
    console.warn("sync failed", err);
    setSnapshot({ sync: "error" });
    return false;
  }
}

let timer: ReturnType<typeof setTimeout> | undefined;

/** Sync shortly after a change, so a burst of writes becomes one upload. */
export function requestSync(): void {
  if (!getSnapshot().account?.verified) return;
  clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), SYNC_DEBOUNCE_MS);
}

let watching = false;

/** Sync after every change and when the app comes back. Called by loadSync(). */
export function watchForChanges(): void {
  if (watching || typeof window === "undefined") return;
  watching = true;
  onLocalChange(requestSync);
  window.addEventListener("online", requestSync);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") requestSync();
  });
}
