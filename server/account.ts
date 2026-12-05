import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { getRedis } from "./redis.js";

/**
 * Email + password accounts, so progress follows the person across devices.
 *
 * Everything lives in the same Upstash Redis the coach's rate limiter uses:
 *   fk:user:{email}   → { salt, hash, createdAt }       (password is scrypt-hashed)
 *   fk:tok:{sha256}   → email                            (sign-in token, 1 year)
 *   fk:sess:{email}   → hash  startedAt → Session JSON   (one field per take)
 *   fk:ver:{email}    → hash  startedAt → version        (cheap manifest for sync)
 *   fk:misc:{email}   → { tips, words, scenarios }       (small per-day records)
 *
 * The device stays the working copy (IndexedDB); this is the shared backup it
 * syncs with. A sync is two steps: the client sends a manifest of what it has,
 * the server answers with what the client is missing and which takes it wants
 * uploaded; the client then uploads those. Nothing is ever overwritten by an
 * older copy, so two phones syncing in any order end up with the same history.
 */

export type Env = Record<string, string | undefined>;
export type Out = { status: number; body: string };

/** The subset of @upstash/redis this module uses — lets tests pass an in-memory fake. */
export interface Store {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown, opts?: { ex: number }): Promise<unknown>;
  del(...keys: string[]): Promise<unknown>;
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<unknown>;
  hgetall<T extends Record<string, unknown>>(key: string): Promise<T | null>;
  hmget<T extends Record<string, unknown>>(key: string, ...fields: string[]): Promise<T | null>;
  hset(key: string, values: Record<string, unknown>): Promise<unknown>;
}

const TOKEN_TTL_SEC = 365 * 24 * 60 * 60;
const MIN_PASSWORD = 8;
const MAX_PASSWORD = 200;
/** Failed sign-ins allowed per email (and per IP) inside the window below. */
const MAX_FAILURES = 10;
const FAILURE_WINDOW_SEC = 15 * 60;
/** Vercel caps a function's request body at 4.5 MB; stay well under it. */
export const MAX_ACCOUNT_BODY_CHARS = 4_000_000;
/** Most takes one upload may carry; the client batches above this. */
export const MAX_UPLOAD_SESSIONS = 40;

/* ————— Records and merge rules (pure, shared with the client) ————— */

/** A tip tick or untick, with when it happened. The later one wins. */
export interface TipState {
  dateISO: string;
  on: boolean;
  at: number;
}
export interface WordPickState {
  wordIndex: number;
  pickedAt: number;
}
export interface ScenarioPickState {
  scenarioId: string;
  pickedAt: number;
}
export interface Misc {
  tips: Record<string, TipState>;
  words: Record<string, WordPickState>;
  scenarios: Record<string, ScenarioPickState>;
}

export function emptyMisc(): Misc {
  return { tips: {}, words: {}, scenarios: {} };
}

/**
 * Combine two copies of the small per-day records.
 *  - tips: the later tick/untick wins, so an untick on one phone isn't undone by the other.
 *  - word of the day: the FIRST draw wins — it's the word the person saw first.
 *  - daily scenario: the LATER pick wins — a reroll is a deliberate change.
 */
export function mergeMisc(a: Misc, b: Misc): Misc {
  const out = emptyMisc();
  for (const [id, t] of [...Object.entries(a.tips ?? {}), ...Object.entries(b.tips ?? {})]) {
    if (!isTip(t)) continue;
    const cur = out.tips[id];
    if (!cur || t.at > cur.at) out.tips[id] = t;
  }
  for (const [d, w] of [...Object.entries(a.words ?? {}), ...Object.entries(b.words ?? {})]) {
    if (!isWord(w)) continue;
    const cur = out.words[d];
    if (!cur || w.pickedAt < cur.pickedAt) out.words[d] = w;
  }
  for (const [d, s] of [...Object.entries(a.scenarios ?? {}), ...Object.entries(b.scenarios ?? {})]) {
    if (!isScenario(s)) continue;
    const cur = out.scenarios[d];
    if (!cur || s.pickedAt > cur.pickedAt) out.scenarios[d] = s;
  }
  return out;
}

function isTip(t: unknown): t is TipState {
  const v = t as TipState;
  return !!v && typeof v.dateISO === "string" && typeof v.on === "boolean" && typeof v.at === "number";
}
function isWord(w: unknown): w is WordPickState {
  const v = w as WordPickState;
  return !!v && typeof v.wordIndex === "number" && typeof v.pickedAt === "number";
}
function isScenario(s: unknown): s is ScenarioPickState {
  const v = s as ScenarioPickState;
  return !!v && typeof v.scenarioId === "string" && typeof v.pickedAt === "number";
}

/**
 * How complete a stored take is. A take is saved first and analysed later, so
 * the analysed copy (with a report) must never be replaced by the bare one.
 */
export function sessionVersion(s: { report?: unknown; progress?: { xpPending?: boolean } }): number {
  if (s.report) return 2;
  if (s.progress && s.progress.xpPending === false) return 1;
  return 0;
}

/**
 * Given what the client has and what the server has (key → version), which
 * takes the client should download and which it should upload.
 */
export function diffManifests(
  client: Record<string, number>,
  server: Record<string, number>,
): { download: string[]; upload: string[] } {
  const download: string[] = [];
  const upload: string[] = [];
  for (const [k, v] of Object.entries(server)) {
    if (!(k in client) || client[k] < v) download.push(k);
  }
  for (const [k, v] of Object.entries(client)) {
    if (!(k in server) || server[k] < v) upload.push(k);
  }
  return { download, upload };
}

/* ————— Passwords and tokens ————— */

export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

function hashPassword(password: string, salt: string): string {
  return scryptSync(password, salt, 64).toString("hex");
}

function passwordMatches(password: string, salt: string, hash: string): boolean {
  const a = Buffer.from(hashPassword(password, salt), "hex");
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Only the token's hash is stored, so a leaked database can't sign anyone in. */
function tokenKey(token: string): string {
  return `fk:tok:${createHash("sha256").update(token).digest("hex")}`;
}

/* ————— Request handling ————— */

const json = (status: number, body: unknown): Out => ({ status, body: JSON.stringify(body) });

interface StoredUser {
  salt: string;
  hash: string;
  createdAt: number;
}

/** Counts a failed sign-in; true once the email or the IP has failed too often. */
async function tooManyFailures(store: Store, email: string, ip: string): Promise<boolean> {
  const keys = [`fk:fail:e:${email}`, `fk:fail:ip:${ip}`];
  const counts = await Promise.all(keys.map((k) => store.get<number>(k)));
  return counts.some((c) => (c ?? 0) >= MAX_FAILURES);
}

async function recordFailure(store: Store, email: string, ip: string): Promise<void> {
  for (const k of [`fk:fail:e:${email}`, `fk:fail:ip:${ip}`]) {
    const n = await store.incr(k);
    if (n === 1) await store.expire(k, FAILURE_WINDOW_SEC);
  }
}

async function emailForToken(store: Store, token: unknown): Promise<string | null> {
  if (typeof token !== "string" || token.length < 32 || token.length > 128) return null;
  return store.get<string>(tokenKey(token));
}

export async function handleAccount(bodyText: string, env: Env, ip: string, storeOverride?: Store): Promise<Out> {
  if (bodyText.length > MAX_ACCOUNT_BODY_CHARS) return json(413, { error: "too_large" });

  const store: Store | null = storeOverride ?? (getRedis(env) as unknown as Store | null);
  if (!store) return json(503, { error: "unavailable" });

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(bodyText);
  } catch {
    return json(400, { error: "bad_json" });
  }
  if (!body || typeof body !== "object") return json(400, { error: "bad_request" });

  switch (body.action) {
    case "signin":
      return signIn(store, body, ip);
    case "sync":
      return sync(store, body);
    case "upload":
      return upload(store, body);
    case "signout": {
      if (typeof body.token === "string") await store.del(tokenKey(body.token));
      return json(200, { ok: true });
    }
    case "delete":
      return deleteAccount(store, body);
    default:
      return json(400, { error: "bad_request" });
  }
}

/**
 * One form for both cases: an email with no account yet creates one; an
 * existing email must match its password. The reply says which happened, so
 * the screen can tell a typo'd address ("account created") from a sign-in.
 */
async function signIn(store: Store, body: Record<string, unknown>, ip: string): Promise<Out> {
  const email = normalizeEmail(body.email);
  if (!email) return json(400, { error: "bad_email" });
  const password = body.password;
  if (typeof password !== "string" || password.length < MIN_PASSWORD || password.length > MAX_PASSWORD) {
    return json(400, { error: "bad_password" });
  }

  if (await tooManyFailures(store, email, ip)) return json(429, { error: "too_many_attempts" });

  const userKey = `fk:user:${email}`;
  const existing = await store.get<StoredUser>(userKey);
  let created = false;
  if (existing) {
    if (!passwordMatches(password, existing.salt, existing.hash)) {
      await recordFailure(store, email, ip);
      return json(401, { error: "wrong_password" });
    }
  } else {
    const salt = randomBytes(16).toString("hex");
    await store.set(userKey, { salt, hash: hashPassword(password, salt), createdAt: Date.now() });
    created = true;
  }

  const token = randomBytes(32).toString("hex");
  await store.set(tokenKey(token), email, { ex: TOKEN_TTL_SEC });
  return json(200, { token, email, created });
}

/**
 * Step one of a sync. The client sends its manifest and its small records;
 * the reply carries the merged small records, the takes it is missing (or has
 * an older copy of), and the keys of the takes the server wants uploaded.
 */
async function sync(store: Store, body: Record<string, unknown>): Promise<Out> {
  const email = await emailForToken(store, body.token);
  if (!email) return json(401, { error: "signed_out" });

  const clientManifest = asNumberRecord(body.manifest);
  const clientMisc = (body.misc && typeof body.misc === "object" ? body.misc : emptyMisc()) as Misc;

  const [serverVersions, storedMisc] = await Promise.all([
    store.hgetall<Record<string, number>>(`fk:ver:${email}`),
    store.get<Misc>(`fk:misc:${email}`),
  ]);

  const misc = mergeMisc(storedMisc ?? emptyMisc(), clientMisc);
  await store.set(`fk:misc:${email}`, misc);

  const { download, upload } = diffManifests(clientManifest, asNumberRecord(serverVersions));
  // Only fetch the takes this device lacks; a full history can run to megabytes.
  // Capped per reply (the client syncs again while `more` is set) to stay
  // under the platform's response-size limit.
  const batch = download.slice(0, MAX_UPLOAD_SESSIONS);
  const found = batch.length > 0 ? await store.hmget<Record<string, unknown>>(`fk:sess:${email}`, ...batch) : null;
  const sessions = batch.map((k) => parseMaybe(found?.[k])).filter(Boolean);

  return json(200, { misc, sessions, wanted: upload, more: download.length > batch.length });
}

/** Step two: the client uploads the takes the server asked for. */
async function upload(store: Store, body: Record<string, unknown>): Promise<Out> {
  const email = await emailForToken(store, body.token);
  if (!email) return json(401, { error: "signed_out" });
  if (!Array.isArray(body.sessions) || body.sessions.length > MAX_UPLOAD_SESSIONS) {
    return json(400, { error: "bad_request" });
  }

  const current = asNumberRecord(await store.hgetall<Record<string, number>>(`fk:ver:${email}`));
  const sessFields: Record<string, string> = {};
  const verFields: Record<string, number> = {};
  for (const raw of body.sessions) {
    if (!raw || typeof raw !== "object") continue;
    const s = raw as { startedAt?: unknown; report?: unknown; progress?: { xpPending?: boolean } };
    if (typeof s.startedAt !== "number" || !Number.isFinite(s.startedAt)) continue;
    const key = String(s.startedAt);
    const v = sessionVersion(s);
    // Never let an older copy replace a more complete one.
    if (key in current && current[key] >= v) continue;
    const { id: _drop, ...rest } = raw as { id?: unknown };
    void _drop;
    sessFields[key] = JSON.stringify(rest);
    verFields[key] = v;
  }
  if (Object.keys(sessFields).length > 0) {
    await store.hset(`fk:sess:${email}`, sessFields);
    await store.hset(`fk:ver:${email}`, verFields);
  }
  return json(200, { saved: Object.keys(sessFields).length });
}

/** Deletes the account and every take stored for it (the reset in Settings, when signed in). */
async function deleteAccount(store: Store, body: Record<string, unknown>): Promise<Out> {
  const email = await emailForToken(store, body.token);
  if (!email) return json(401, { error: "signed_out" });
  await store.del(
    `fk:user:${email}`,
    `fk:sess:${email}`,
    `fk:ver:${email}`,
    `fk:misc:${email}`,
  );
  if (typeof body.token === "string") await store.del(tokenKey(body.token));
  return json(200, { ok: true });
}

function asNumberRecord(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!v || typeof v !== "object") return out;
  for (const [k, n] of Object.entries(v)) {
    const num = typeof n === "number" ? n : Number(n);
    if (Number.isFinite(num)) out[k] = num;
  }
  return out;
}

/** Upstash auto-parses JSON values; accept either a parsed object or a string. */
function parseMaybe(v: unknown): unknown {
  if (typeof v === "string") {
    try {
      return JSON.parse(v);
    } catch {
      return null;
    }
  }
  return v ?? null;
}
