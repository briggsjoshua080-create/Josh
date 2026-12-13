import { useSyncExternalStore } from "react";
import type { Lang } from "./types";

/**
 * Email + password sign-in and progress sync (server side: server/account.ts).
 *
 * The device keeps working offline exactly as before; signing in adds a copy
 * in the person's account. Whatever this device already has is merged into
 * the account on sign-in — nothing local is thrown away — and every later
 * change is uploaded a moment after it happens.
 *
 * This module is the account *state* and the sign-in calls only. It must not
 * import db.ts: the signed-out pages (landing, sign-in, the emailed links) use
 * it, and db.ts pulls in all the scenario and word data. Everything that reads
 * or writes the local database lives in accountSync.ts, loaded with import().
 */

const ACCOUNT_KEY = "fakundiae.account";

export interface Account {
  email: string;
  token: string;
  /** False until the emailed confirmation link is used; nothing syncs before that. */
  verified: boolean;
}

export type SyncState = "idle" | "syncing" | "error";

export interface Snapshot {
  account: Account | null;
  sync: SyncState;
  lastSyncedAt: number | null;
}

/* ————— State the Settings screen subscribes to ————— */

let snapshot: Snapshot = { account: readAccount(), sync: "idle", lastSyncedAt: null };
const subscribers = new Set<() => void>();

/** For accountSync.ts only. */
export function getSnapshot(): Snapshot {
  return snapshot;
}

/** For accountSync.ts only. */
export function setSnapshot(patch: Partial<Snapshot>) {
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

/** For accountSync.ts only (and the sign-in calls below). */
export function writeAccount(a: Account | null) {
  try {
    if (a) localStorage.setItem(ACCOUNT_KEY, JSON.stringify(a));
    else localStorage.removeItem(ACCOUNT_KEY);
  } catch {
    /* storage blocked: signed in for this visit only */
  }
  setSnapshot({ account: a });
}

/* ————— Loading the sync code ————— */

type SyncModule = typeof import("./accountSync");
let syncModule: Promise<SyncModule> | null = null;

/**
 * The sync code (and with it db.ts and the lesson data), loaded on first use.
 * Loading it also starts listening for local changes, so a device that signs
 * in during this visit keeps syncing without a reload.
 */
export function loadSync(): Promise<SyncModule> {
  return (syncModule ??= import("./accountSync").then(
    (m) => {
      m.watchForChanges();
      return m;
    },
    (err) => {
      // Offline before the chunk was ever cached: try again next time.
      syncModule = null;
      throw err;
    },
  ));
}

function syncNow(): Promise<boolean> {
  return loadSync().then((m) => m.syncNow());
}

/** Called once at launch: a confirmed account syncs now; a signed-out visitor loads nothing. */
export function startAccountSync(): void {
  if (snapshot.account?.verified) void syncNow();
}

/* ————— Talking to /api/account ————— */

export class AccountError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

/** For accountSync.ts only (and the sign-in calls below). */
export async function call<T>(body: Record<string, unknown>): Promise<T> {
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
    // Just forget the account; the progress stays on the device. (No sync
    // code needed: this runs on the signed-out "check your email" screen.)
    try {
      await call({ action: "signout", token: account.token });
    } catch {
      /* the token expires on its own */
    }
    writeAccount(null);
    return;
  }
  await (await loadSync()).signOutConfirmed(force);
}

/** The Settings reset, when signed in: deletes the account's copy too. */
export async function deleteAccountData(): Promise<void> {
  const account = snapshot.account;
  if (!account) return;
  await call({ action: "delete", token: account.token });
  writeAccount(null);
}
