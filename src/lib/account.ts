import { useSyncExternalStore } from "react";
import { db, recomputeProgress, resetAllData } from "./db";
import { onLocalChange, tipRemovals } from "./changes";
import type { Lang, Session } from "./types";

/**
 * Email + password sign-in and progress sync (server side: server/account.ts).
 *
 * The device keeps working offline exactly as before; signing in adds a copy
 * in the person's account. Whatever this device already has is merged into
 * the account on sign-in — nothing local is thrown away — and every later
 * change is uploaded a moment after it happens.
 */

const ACCOUNT_KEY = "fakundiae.account";
const SYNC_DEBOUNCE_MS = 1500;
/** Matches MAX_UPLOAD_SESSIONS on the server. */
const UPLOAD_BATCH = 40;

export interface Account {
  email: string;
  token: string;
  /** False until the emailed confirmation link is used; nothing syncs before that. */
  verified: boolean;
}

export type SyncState = "idle" | "syncing" | "error";

interface Snapshot {
  account: Account | null;
  sync: SyncState;
  lastSyncedAt: number | null;
}

/* ————— State the Settings screen subscribes to ————— */

let snapshot: Snapshot = { account: readAccount(), sync: "idle", lastSyncedAt: null };
const subscribers = new Set<() => void>();

function setSnapshot(patch: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...patch };
  for (const fn of subscribers) fn();
}

export function useAccount(): Snapshot {
  return useSyncExternalStore(
    (fn) => {
      subscribers.add(fn);
      return () => subscribers.delete(fn);
    },
    () => snapshot,
  );
}

function readAccount(): Account | null {
  try {
    const v = JSON.parse(localStorage.getItem(ACCOUNT_KEY) ?? "null");
    return v && typeof v.email === "string" && typeof v.token === "string"
      ? { email: v.email, token: v.token, verified: v.verified !== false }
      : null;
  } catch {
    return null;
  }
}

function writeAccount(a: Account | null) {
  try {
    if (a) localStorage.setItem(ACCOUNT_KEY, JSON.stringify(a));
    else localStorage.removeItem(ACCOUNT_KEY);
  } catch {
    /* storage blocked: signed in for this visit only */
  }
  setSnapshot({ account: a });
}

/* ————— Talking to /api/account ————— */

export class AccountError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

async function call<T>(body: Record<string, unknown>): Promise<T> {
  let res: Response;
  try {
    res = await fetch("/api/account", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new AccountError("offline");
  }
  let data: Record<string, unknown> = {};
  try {
    data = await res.json();
  } catch {
    /* non-JSON error page */
  }
  if (!res.ok) throw new AccountError(typeof data.error === "string" ? data.error : "server_error");
  return data as T;
}

/**
 * Sign in, or create the account if this email is new. A new account has to be
 * confirmed from the email we send before anything syncs; an account that is
 * already confirmed starts merging this device's progress right away.
 */
export async function signIn(
  email: string,
  password: string,
  lang: Lang,
): Promise<{ created: boolean; verified: boolean; mailSent: boolean }> {
  const out = await call<{ token: string; email: string; created: boolean; verified: boolean; mailSent: boolean }>({
    action: "signin",
    email,
    password,
    lang,
  });
  writeAccount({ email: out.email, token: out.token, verified: out.verified });
  if (out.verified) await syncNow();
  return { created: out.created, verified: out.verified, mailSent: out.mailSent };
}

/** Whether this email already has an account, so the log-in screen can ask for the right fields. */
export async function emailHasAccount(email: string): Promise<boolean> {
  return (await call<{ exists: boolean }>({ action: "lookup", email })).exists;
}

/** Emails a reset link. The answer is the same whether or not the address has an account. */
export async function forgotPassword(email: string, lang: Lang): Promise<void> {
  await call({ action: "forgot", email, lang });
}

/**
 * Sets a new password from the emailed link. The person ends up signed in
 * (and their progress synced) unless this device is signed in as someone else,
 * in which case nothing is touched and they sign in themselves.
 */
export async function resetPassword(token: string, password: string, lang: Lang): Promise<{ signedIn: boolean }> {
  const out = await call<{ token: string; email: string }>({ action: "reset", token, password, lang });
  const current = snapshot.account;
  if (current && current.email !== out.email) return { signedIn: false };
  writeAccount({ email: out.email, token: out.token, verified: true });
  void syncNow();
  return { signedIn: true };
}

/** The emailed confirmation link. If this device is waiting on that very email, it starts syncing. */
export async function confirmEmail(token: string): Promise<void> {
  const out = await call<{ email: string }>({ action: "verify", token });
  const current = snapshot.account;
  if (current && current.email === out.email && !current.verified) {
    writeAccount({ ...current, verified: true });
    void syncNow();
  }
}

/** For a device that is waiting on its confirmation: has the link been used yet? */
export async function refreshVerification(): Promise<boolean> {
  const current = snapshot.account;
  if (!current) return false;
  if (current.verified) return true;
  try {
    const out = await call<{ verified: boolean }>({ action: "status", token: current.token });
    if (!out.verified) return false;
  } catch (err) {
    if (err instanceof AccountError && err.code === "signed_out") writeAccount(null);
    throw err;
  }
  writeAccount({ ...current, verified: true });
  void syncNow();
  return true;
}

export async function resendConfirmation(lang: Lang): Promise<void> {
  const current = snapshot.account;
  if (!current) return;
  await call({ action: "resend", token: current.token, lang });
}

/**
 * Sign out and remove this person's progress from the device — it stays in
 * the account. Refuses (throws) if the latest changes couldn't be uploaded
 * first, unless `force` is set, so signing out can't silently lose a take.
 */
export async function signOut(force = false): Promise<void> {
  const account = snapshot.account;
  if (!account) return;
  if (!account.verified) {
    // Nothing from this device was ever uploaded, so wiping it would lose it.
    // Just forget the account; the progress stays on the device.
    try {
      await call({ action: "signout", token: account.token });
    } catch {
      /* the token expires on its own */
    }
    writeAccount(null);
    return;
  }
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

/** The Settings reset, when signed in: deletes the account's copy too. */
export async function deleteAccountData(): Promise<void> {
  const account = snapshot.account;
  if (!account) return;
  await call({ action: "delete", token: account.token });
  writeAccount(null);
}

/* ————— Sync ————— */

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
  if (!snapshot.account || !snapshot.account.verified) return Promise.resolve(false);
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
      } while (again && snapshot.account);
    } finally {
      inFlight = null;
    }
    return ok;
  })();
  return inFlight;
}

async function runSync(): Promise<boolean> {
  const account = snapshot.account;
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
  if (!snapshot.account?.verified) return;
  clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), SYNC_DEBOUNCE_MS);
}

let started = false;

/** Called once at launch: sync now, after every change, and when the app comes back. */
export function startAccountSync(): void {
  if (started || typeof window === "undefined") return;
  started = true;
  onLocalChange(requestSync);
  window.addEventListener("online", requestSync);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") requestSync();
  });
  if (snapshot.account?.verified) void syncNow();
}
