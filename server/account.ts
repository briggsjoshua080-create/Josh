import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { getRedis } from "./redis.js";
import { cancelForDeletedAccount } from "./billing.js";
import { appUrl, linkMessage, passwordChangedMessage, resendMailer, type Lang, type Mailer } from "./mail.js";

/**
 * Email + password accounts, so progress follows the person across devices.
 *
 * Everything lives in the same Upstash Redis the coach's rate limiter uses:
 *   fk:user:{email}   → { salt, hash, createdAt, verified?, minIat? }  (password is scrypt-hashed)
 *   fk:tok:{sha256}   → { email, iat }                   (sign-in token, 1 year)
 *   fk:vt:{sha256}    → email                            (confirm-email link, 24 h)
 *   fk:rt:{sha256}    → email                            (reset-password link, 1 h, single use)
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
const VERIFY_TTL_SEC = 24 * 60 * 60;
const RESET_TTL_SEC = 60 * 60;
/** Emails the app may send per address / per IP in an hour (sign-up, resend, forgot). */
const MAIL_WINDOW_SEC = 60 * 60;
const MAX_MAILS_PER_EMAIL = 5;
const MAX_MAILS_PER_IP = 20;
/** "Does this email have an account?" checks allowed per IP in the failure window. */
const MAX_LOOKUPS_PER_IP = 40;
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
  /**
   * False until the owner clicks the link in the confirmation email. Absent on
   * accounts made before confirmation existed, which count as confirmed.
   */
  verified?: boolean;
  /** Sign-in tokens issued before this moment are void (set by a password reset). */
  minIat?: number;
}

const isVerified = (u: StoredUser) => u.verified !== false;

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

const sha = (v: string) => createHash("sha256").update(v).digest("hex");

export interface Authed {
  email: string;
  user: StoredUser;
}

/** The account a sign-in token belongs to, or null if it is unknown, expired or voided. */
export async function authenticate(store: Store, token: unknown): Promise<Authed | null> {
  if (typeof token !== "string" || token.length < 32 || token.length > 128) return null;
  const rec = await store.get<string | { email: string; iat: number }>(tokenKey(token));
  if (!rec) return null;
  // Tokens from before resets existed were stored as a bare email string.
  const email = typeof rec === "string" ? rec : rec.email;
  const iat = typeof rec === "string" ? 0 : rec.iat;
  const user = await store.get<StoredUser>(`fk:user:${email}`);
  if (!user || (user.minIat && iat < user.minIat)) return null;
  return { email, user };
}

async function issueToken(store: Store, email: string): Promise<string> {
  const token = randomBytes(32).toString("hex");
  await store.set(tokenKey(token), { email, iat: Date.now() }, { ex: TOKEN_TTL_SEC });
  return token;
}

/** A one-off link token. Only its hash is stored, like sign-in tokens. */
async function issueLinkToken(store: Store, kind: "vt" | "rt", email: string, ttl: number): Promise<string> {
  const token = randomBytes(32).toString("hex");
  await store.set(`fk:${kind}:${sha(token)}`, email, { ex: ttl });
  return token;
}

async function readLinkToken(store: Store, kind: "vt" | "rt", token: unknown): Promise<string | null> {
  if (typeof token !== "string" || token.length < 32 || token.length > 128) return null;
  return store.get<string>(`fk:${kind}:${sha(token)}`);
}

/** Counts an outgoing email against the per-address and per-IP hourly limits. */
async function mailAllowed(store: Store, email: string, ip: string): Promise<boolean> {
  let ok = true;
  for (const [key, max] of [
    [`fk:mail:e:${email}`, MAX_MAILS_PER_EMAIL],
    [`fk:mail:ip:${ip}`, MAX_MAILS_PER_IP],
  ] as const) {
    const n = await store.incr(key);
    if (n === 1) await store.expire(key, MAIL_WINDOW_SEC);
    if (n > max) ok = false;
  }
  return ok;
}

const langOf = (body: Record<string, unknown>): Lang => (body.lang === "de" ? "de" : "en");

interface Ctx {
  store: Store;
  env: Env;
  ip: string;
  /** Null when no mail provider is configured (dev, tests). */
  mail: Mailer | null;
}

export async function handleAccount(
  bodyText: string,
  env: Env,
  ip: string,
  storeOverride?: Store,
  mailerOverride?: Mailer,
): Promise<Out> {
  if (bodyText.length > MAX_ACCOUNT_BODY_CHARS) return json(413, { error: "too_large" });

  const store: Store | null = storeOverride ?? (getRedis(env) as unknown as Store | null);
  if (!store) return json(503, { error: "unavailable" });
  const ctx: Ctx = { store, env, ip, mail: mailerOverride ?? resendMailer(env) };

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(bodyText);
  } catch {
    return json(400, { error: "bad_json" });
  }
  if (!body || typeof body !== "object") return json(400, { error: "bad_request" });

  switch (body.action) {
    case "signin":
      return signIn(ctx, body);
    case "sync":
      return sync(store, body);
    case "upload":
      return upload(store, body);
    case "lookup":
      return lookup(ctx, body);
    case "status":
      return status(store, body);
    case "resend":
      return resendVerification(ctx, body);
    case "verify":
      return verifyEmail(store, body);
    case "forgot":
      return forgotPassword(ctx, body);
    case "reset":
      return resetPassword(ctx, body);
    case "signout": {
      if (typeof body.token === "string") await store.del(tokenKey(body.token));
      return json(200, { ok: true });
    }
    case "delete":
      return deleteAccount(store, ctx.env, body);
    default:
      return json(400, { error: "bad_request" });
  }
}

async function sendVerification(ctx: Ctx, email: string, lang: Lang): Promise<boolean> {
  if (!ctx.mail) return false;
  try {
    const token = await issueLinkToken(ctx.store, "vt", email, VERIFY_TTL_SEC);
    await ctx.mail(linkMessage("verify", lang, email, `${appUrl(ctx.env)}/confirm?token=${token}`));
    return true;
  } catch (err) {
    console.error("verification email failed", err);
    return false;
  }
}

/**
 * One form for both cases: an email with no account yet creates one; an
 * existing email must match its password. The reply says which happened, so
 * the screen can tell a typo'd address ("account created") from a sign-in.
 *
 * With a mail provider configured, a new account starts unconfirmed: it can
 * sign in, but nothing syncs until the owner clicks the emailed link, so
 * nobody can claim an address that isn't theirs.
 */
async function signIn(ctx: Ctx, body: Record<string, unknown>): Promise<Out> {
  const { store, ip } = ctx;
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
  let verified = true;
  let mailSent = false;
  if (existing) {
    if (!passwordMatches(password, existing.salt, existing.hash)) {
      await recordFailure(store, email, ip);
      return json(401, { error: "wrong_password" });
    }
    verified = isVerified(existing);
  } else {
    if (ctx.mail && !(await mailAllowed(store, email, ip))) return json(429, { error: "too_many_emails" });
    const salt = randomBytes(16).toString("hex");
    verified = !ctx.mail;
    const user: StoredUser = { salt, hash: hashPassword(password, salt), createdAt: Date.now(), verified };
    await store.set(userKey, user);
    created = true;
    if (!verified) mailSent = await sendVerification(ctx, email, langOf(body));
  }

  return json(200, { token: await issueToken(store, email), email, created, verified, mailSent });
}

/**
 * Lets the single log-in screen decide between "log in" and "create account"
 * (which also asks to repeat the password). It tells a stranger whether an
 * address is registered, as signing in always has, so it is limited per IP.
 */
async function lookup(ctx: Ctx, body: Record<string, unknown>): Promise<Out> {
  const email = normalizeEmail(body.email);
  if (!email) return json(400, { error: "bad_email" });
  const key = `fk:look:ip:${ctx.ip}`;
  const n = await ctx.store.incr(key);
  if (n === 1) await ctx.store.expire(key, FAILURE_WINDOW_SEC);
  if (n > MAX_LOOKUPS_PER_IP) return json(429, { error: "too_many_attempts" });
  return json(200, { exists: !!(await ctx.store.get<StoredUser>(`fk:user:${email}`)) });
}

/** Whether the account behind a token has confirmed its email yet. */
async function status(store: Store, body: Record<string, unknown>): Promise<Out> {
  const auth = await authenticate(store, body.token);
  if (!auth) return json(401, { error: "signed_out" });
  return json(200, { verified: isVerified(auth.user) });
}

/** Sends the confirmation email again (lost, expired, or never arrived). */
async function resendVerification(ctx: Ctx, body: Record<string, unknown>): Promise<Out> {
  const auth = await authenticate(ctx.store, body.token);
  if (!auth) return json(401, { error: "signed_out" });
  if (isVerified(auth.user)) return json(200, { verified: true });
  if (!ctx.mail) return json(503, { error: "unavailable" });
  if (!(await mailAllowed(ctx.store, auth.email, ctx.ip))) return json(429, { error: "too_many_emails" });
  if (!(await sendVerification(ctx, auth.email, langOf(body)))) return json(502, { error: "mail_failed" });
  return json(200, { verified: false });
}

/** The page behind the emailed link posts here. Safe to open twice. */
async function verifyEmail(store: Store, body: Record<string, unknown>): Promise<Out> {
  const email = await readLinkToken(store, "vt", body.token);
  const user = email ? await store.get<StoredUser>(`fk:user:${email}`) : null;
  if (!email || !user) return json(400, { error: "bad_token" });
  if (!isVerified(user)) await store.set(`fk:user:${email}`, { ...user, verified: true });
  return json(200, { ok: true, email });
}

/**
 * Always answers "ok" for a well-formed address, whether or not an account
 * exists, so the form can't be used to find out who has one.
 */
async function forgotPassword(ctx: Ctx, body: Record<string, unknown>): Promise<Out> {
  const email = normalizeEmail(body.email);
  if (!email) return json(400, { error: "bad_email" });
  if (!ctx.mail) return json(503, { error: "unavailable" });
  if (!(await mailAllowed(ctx.store, email, ctx.ip))) return json(429, { error: "too_many_emails" });

  const user = await ctx.store.get<StoredUser>(`fk:user:${email}`);
  if (user) {
    try {
      const token = await issueLinkToken(ctx.store, "rt", email, RESET_TTL_SEC);
      await ctx.mail(linkMessage("reset", langOf(body), email, `${appUrl(ctx.env)}/reset?token=${token}`));
    } catch (err) {
      // Not surfaced: a different answer here would reveal that the account exists.
      console.error("reset email failed", err);
    }
  }
  return json(200, { ok: true });
}

/**
 * Sets a new password from an emailed link. The link works once; the person is
 * signed in afterwards, every older sign-in is voided, and the address counts
 * as confirmed (they just proved they own it).
 */
async function resetPassword(ctx: Ctx, body: Record<string, unknown>): Promise<Out> {
  const { store } = ctx;
  const password = body.password;
  if (typeof password !== "string" || password.length < MIN_PASSWORD || password.length > MAX_PASSWORD) {
    return json(400, { error: "bad_password" });
  }
  const email = await readLinkToken(store, "rt", body.token);
  const user = email ? await store.get<StoredUser>(`fk:user:${email}`) : null;
  if (!email || !user) return json(400, { error: "bad_token" });

  await store.del(`fk:rt:${sha(body.token as string)}`);
  const salt = randomBytes(16).toString("hex");
  await store.set(`fk:user:${email}`, {
    ...user,
    salt,
    hash: hashPassword(password, salt),
    verified: true,
    minIat: Date.now(),
  });
  // A lockout from earlier wrong guesses shouldn't outlive the fix.
  await store.del(`fk:fail:e:${email}`);

  if (ctx.mail) {
    try {
      await ctx.mail(passwordChangedMessage(langOf(body), email));
    } catch (err) {
      console.error("password-changed email failed", err);
    }
  }
  return json(200, { token: await issueToken(store, email), email });
}

/**
 * Step one of a sync. The client sends its manifest and its small records;
 * the reply carries the merged small records, the takes it is missing (or has
 * an older copy of), and the keys of the takes the server wants uploaded.
 */
async function sync(store: Store, body: Record<string, unknown>): Promise<Out> {
  const auth = await authenticate(store, body.token);
  if (!auth) return json(401, { error: "signed_out" });
  if (!isVerified(auth.user)) return json(403, { error: "unverified" });
  const { email } = auth;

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
  const auth = await authenticate(store, body.token);
  if (!auth) return json(401, { error: "signed_out" });
  if (!isVerified(auth.user)) return json(403, { error: "unverified" });
  const { email } = auth;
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
async function deleteAccount(store: Store, env: Env, body: Record<string, unknown>): Promise<Out> {
  const auth = await authenticate(store, body.token);
  if (!auth) return json(401, { error: "signed_out" });
  const { email } = auth;
  // A Pro subscription must not keep billing after the account is gone. If it
  // can't be cancelled right now, keep the account so nobody is charged for nothing.
  try {
    await cancelForDeletedAccount(store, env, email);
  } catch (err) {
    console.error("cancelling the subscription failed", err);
    return json(502, { error: "billing_failed" });
  }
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
