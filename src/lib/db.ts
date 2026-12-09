import Dexie, { type EntityTable } from "dexie";
import type { DailyPick, DailyScenarioPick, Session, TipCheck } from "./types";
import {
  overallFromEight,
  progressFromSessions,
  unscorableMetrics,
  xpForScore,
  WORD_OF_DAY_BONUS,
  TIP_CHECK_XP,
  type ProgressState,
} from "./progression";
import {
  DAILY_WORD_COUNT,
  RECENT_WORD_MEMORY,
  RECENT_DAILY_MEMORY,
  pickWordIndex,
  pickScenario,
  dailyPoolFor,
} from "./daily";
import { notifyLocalChange, recordTipRemoval } from "./changes";

/**
 * All user data lives here, on-device: this is the working copy. When the
 * person is signed in, lib/account.ts syncs it with their account so it
 * survives a lost phone and follows them to other devices.
 * IndexedDB (not localStorage) because transcripts and history grow long.
 */
/**
 * The database is still named "orato" on purpose. The app was renamed to
 * Fakundiae, but IndexedDB names and the orato.* localStorage keys are where
 * existing users' sessions and settings live; renaming them would open an empty
 * database and look like total data loss.
 */
const db = new Dexie("orato") as Dexie & {
  sessions: EntityTable<Session, "id">;
  progress: EntityTable<ProgressState, "id">;
  dailyPicks: EntityTable<DailyPick, "dateISO">;
  dailyScenarioPicks: EntityTable<DailyScenarioPick, "dateISO">;
  tipChecks: EntityTable<TipCheck, "id">;
};

db.version(1).stores({
  sessions: "++id, dateISO, kind, startedAt, day",
});

// v2: aggregate progression state (cumulative XP, level, rolling stat
// averages/trends). Single row, keyed "main"; sessions table is unchanged.
db.version(2).stores({
  sessions: "++id, dateISO, kind, startedAt, day",
  progress: "id",
});

// v3: "use the daily word in a sentence" bonuses, one row per calendar day.
// Removed in v5 — the feature was retired.
db.version(3).stores({
  sessions: "++id, dateISO, kind, startedAt, day",
  progress: "id",
  wordBonuses: "dateISO",
});

// v4: the randomly drawn word of the day, one row per calendar day. Keyed by
// date rather than by day number so it is independent of the path/progress.
db.version(4).stores({
  sessions: "++id, dateISO, kind, startedAt, day",
  progress: "id",
  wordBonuses: "dateISO",
  dailyPicks: "dateISO",
});

// v5: drops wordBonuses (the "use it in a sentence" flow was removed) and
// adds dailyScenarioPicks — the randomly drawn daily-challenge scenario,
// one row per calendar day, mirroring dailyPicks' pattern.
db.version(5).stores({
  sessions: "++id, dateISO, kind, startedAt, day",
  progress: "id",
  wordBonuses: null,
  dailyPicks: "dateISO",
  dailyScenarioPicks: "dateISO",
});

// v6: ticked-off daily communication insights (10 XP each). Only adds a table;
// the sessions index string is untouched.
db.version(6).stores({
  sessions: "++id, dateISO, kind, startedAt, day",
  progress: "id",
  wordBonuses: null,
  dailyPicks: "dateISO",
  dailyScenarioPicks: "dateISO",
  tipChecks: "id, dateISO",
});

/**
 * The `.stores()` strings above are APPEND-ONLY. Editing one in place rather
 * than adding a new version number gets silently "rescued" by Dexie's
 * SchemaDiff path — a console warning and an auto-patch — which also ratchets
 * the underlying IndexedDB version and can cause a later `.upgrade()` callback
 * to be skipped. Add a version; never rewrite one.
 *
 * Why every upgrade path is safe today: the `sessions` index string is
 * byte-identical across all five versions, so no version ever reindexes the one
 * table holding data the user cannot get back. Keep it that way.
 */
export { db };

/**
 * Surface a store that refuses to open. IndexedDB can fail for reasons that
 * have nothing to do with migrations — private browsing, restricted storage, a
 * corrupt store, quota exhaustion, or another tab holding a version upgrade.
 * Screens render their own recovery card (see LoadError); this exists so the
 * failure is logged once rather than surfacing only as an unhandled rejection.
 */
db.open().catch((err) => {
  console.error("IndexedDB failed to open:", err);
});

// Another tab upgraded the schema (or reset all data): close this connection
// so it doesn't block them, then reload onto the current code.
//
// Closing alone left this page with a database it could never reopen: every
// read showed the error card and every Finish failed with "couldn't save",
// with a reload the only way out — which used to destroy the take. The take
// now survives a reload (the recorder writes its draft on pagehide and puts it
// back on the same screen), so reloading straight away is the safe exit.
db.on("versionchange", () => {
  console.warn("IndexedDB version changed in another tab; reloading.");
  db.close();
  try {
    window.location.reload();
  } catch {
    /* not in a browser (tests): closing is all there is to do */
  }
  return false;
});

export function todayISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * The calendar date a session belongs to, anchored to when the recording
 * STARTED rather than when it was saved. A take begun at 23:59 finishes on
 * the following date; stamping it then would leave the day the user actually
 * practiced with no session at all, breaking a streak with no way to repair
 * it (no accounts, no backup, no edit UI).
 */
export function sessionDateISO(startedAt: number): string {
  return todayISO(new Date(startedAt));
}

export async function saveSession(s: Session): Promise<number> {
  const id = (await db.sessions.add(s)) as number;
  notifyLocalChange();
  return id;
}

export async function getSession(id: number): Promise<Session | undefined> {
  return db.sessions.get(id);
}

export async function allSessions(): Promise<Session[]> {
  return db.sessions.orderBy("startedAt").toArray();
}

/**
 * Recompute the aggregate progression state from all stored sessions and
 * persist it. Recompute-from-source keeps XP idempotent: re-running after a
 * retry or a re-opened report can never double-award.
 */
export async function recomputeProgress(): Promise<ProgressState> {
  const [sessions, tipCount] = await Promise.all([db.sessions.toArray(), db.tipChecks.count()]);
  const state = progressFromSessions(sessions, tipCount * TIP_CHECK_XP);
  await db.progress.put(state);
  return state;
}

/** Total XP from ticked-off insights; add to progressFromSessions' bonusXp. */
export async function tipCheckXp(): Promise<number> {
  return (await db.tipChecks.count()) * TIP_CHECK_XP;
}

/** Tip indices (position in today's list of three) ticked off on a date. */
export async function checkedTipsFor(dateISO = todayISO()): Promise<number[]> {
  const rows = await db.tipChecks.where("dateISO").equals(dateISO).toArray();
  return rows.map((r) => Number(r.id.split("|")[1]));
}

/**
 * Tick (or untick) one of a date's insights, then refresh the stored XP.
 * The row is the XP, so ticking twice can never award twice. Returns the new
 * checked state.
 */
export async function setTipChecked(index: number, checked: boolean, dateISO = todayISO()): Promise<boolean> {
  const id = `${dateISO}|${index}`;
  if (checked) await db.tipChecks.put({ id, dateISO, checkedAt: Date.now() });
  else {
    await db.tipChecks.delete(id);
    recordTipRemoval(id, dateISO);
  }
  await recomputeProgress();
  notifyLocalChange();
  return checked;
}

/**
 * The word slot drawn for a local date, drawing and persisting one the first
 * time that date is asked for. The row is what makes the pick stable: reopen
 * the app, switch language, reload — same word until the calendar date rolls
 * over, at which point a fresh draw happens.
 *
 * Runs inside a transaction so two components mounting at once can't each
 * draw a different word for the same day.
 */
export async function dailyWordIndex(dateISO = todayISO()): Promise<number> {
  return db.transaction("rw", db.dailyPicks, async () => {
    const existing = await db.dailyPicks.get(dateISO);
    if (existing) return existing.wordIndex;

    // The most recent picks before today, newest first — ISO dates sort
    // lexicographically, so key order is date order.
    const recent = await db.dailyPicks
      .where("dateISO")
      .below(dateISO)
      .reverse()
      .limit(RECENT_WORD_MEMORY)
      .toArray();

    const wordIndex = pickWordIndex(
      DAILY_WORD_COUNT,
      recent.map((p) => p.wordIndex),
    );
    await db.dailyPicks.put({ dateISO, wordIndex, pickedAt: Date.now() });
    notifyLocalChange();
    return wordIndex;
  });
}

/**
 * The daily-challenge scenario drawn for a local date, drawing and persisting
 * one the first time that date is asked for — mirrors dailyWordIndex above,
 * so Today.tsx and Session.tsx always agree on the same scenario for the
 * same calendar date. `accountDay` (from dailyPathState()) picks which tier
 * pool the draw comes from (see dailyPoolFor in lib/daily.ts).
 */
export async function dailyScenarioId(accountDay: number, dateISO = todayISO()): Promise<string> {
  return db.transaction("rw", db.dailyScenarioPicks, async () => {
    const existing = await db.dailyScenarioPicks.get(dateISO);
    if (existing) return existing.scenarioId;

    const recent = await db.dailyScenarioPicks
      .where("dateISO")
      .below(dateISO)
      .reverse()
      .limit(RECENT_DAILY_MEMORY)
      .toArray();

    const pick = pickScenario(
      dailyPoolFor(accountDay),
      recent.map((p) => p.scenarioId),
    );
    await db.dailyScenarioPicks.put({ dateISO, scenarioId: pick.id, pickedAt: Date.now() });
    notifyLocalChange();
    return pick.id;
  });
}

/**
 * Every scenario rejected by a reroll this session, so pressing it twice can't
 * walk A → B → A. In memory only: it's a within-session nicety, and the
 * calendar-keyed row remains the single source of truth for today's pick.
 */
const rejectedToday = new Set<string>();
/** The date rejectedToday belongs to — it is cleared when the date rolls over. */
let rejectedDate = "";

/** Pick a different daily scenario, excluding the one on screen, those already rerolled away, and recent days'. */
export async function rerollDailyScenario(accountDay: number, dateISO = todayISO()): Promise<string> {
  return db.transaction("rw", db.dailyScenarioPicks, async () => {
    const recent = await db.dailyScenarioPicks
      .where("dateISO")
      .below(dateISO)
      .reverse()
      .limit(RECENT_DAILY_MEMORY)
      .toArray();

    if (rejectedDate !== dateISO) {
      rejectedToday.clear();
      rejectedDate = dateISO;
    }
    const current = await db.dailyScenarioPicks.get(dateISO);
    if (current) rejectedToday.add(current.scenarioId);
    const recentIds = recent.map((p) => p.scenarioId);

    const pick = pickScenario(dailyPoolFor(accountDay), [...rejectedToday, ...recentIds]);
    await db.dailyScenarioPicks.put({ dateISO, scenarioId: pick.id, pickedAt: Date.now() });
    notifyLocalChange();
    return pick.id;
  });
}

/**
 * Wipe every trace of the user from this device: the whole IndexedDB database
 * (sessions, transcripts, XP/progress) plus all orato.* localStorage keys
 * (settings/preferences). Callers should hard-reload afterwards so the app
 * boots into its first-launch state on empty stores.
 *
 * The daily word and scenario picks are deliberately carried across the wipe.
 * They are not user progress — they are calendar-keyed random draws — and
 * restoring them is what guarantees a reset can never rewind either draw to
 * "day one" or change the pick out from under the user mid-day.
 */
export async function resetAllData(): Promise<void> {
  let wordPicks: DailyPick[] = [];
  let scenarioPicks: DailyScenarioPick[] = [];
  try {
    [wordPicks, scenarioPicks] = await Promise.all([
      db.dailyPicks.toArray(),
      db.dailyScenarioPicks.toArray(),
    ]);
  } catch {
    // Nothing drawn yet, or the store predates these versions — nothing to carry over.
  }

  await db.delete();
  try {
    for (const key of Object.keys(localStorage)) {
      // "orato." is the legacy prefix (kept so existing settings survive the
      // rename); "fakundiae." is for keys added since.
      if (key.startsWith("orato.") || key.startsWith("fakundiae.")) localStorage.removeItem(key);
    }
  } catch {
    /* storage blocked — nothing persisted there to clear */
  }

  // Unconditionally: Dexie does not auto-reopen after an explicit delete(), so
  // skipping this left the database closed and the next table access throwing
  // DatabaseClosedError — reachable for anyone who resets before a pick exists.
  await db.open();
  if (wordPicks.length > 0) await db.dailyPicks.bulkPut(wordPicks);
  if (scenarioPicks.length > 0) await db.dailyScenarioPicks.bulkPut(scenarioPicks);
}

/**
 * Ask the browser to treat this origin's storage as persistent.
 *
 * Without it the bucket is "best-effort": browsers evict those first under
 * storage pressure, and iOS clears them after seven days of disuse for a PWA
 * that has not been added to the home screen. Since this app is the only copy
 * of the user's history, that is silent data loss with no user action involved.
 *
 * Returns whether storage is persisted, or null if the browser has no opinion.
 * Safe to call repeatedly; the browser only prompts (where it prompts at all)
 * once per origin.
 */
export async function requestPersistentStorage(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persist) return null;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}

/** Whether the browser has already granted persistent storage for this origin. */
export async function isStoragePersisted(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persisted) return null;
    return await navigator.storage.persisted();
  } catch {
    return null;
  }
}

/**
 * One-off repair for typed takes analysed before they could get an overall
 * score: they were stored with overallScore null and 0 XP. Idempotent — a
 * repaired session no longer matches — and returns how many were fixed.
 */
export async function repairTypedSessions(): Promise<number> {
  const broken = (await db.sessions.toArray()).filter(
    (s) =>
      s.metrics?.typed &&
      s.report &&
      s.progress &&
      !s.progress.xpPending &&
      s.progress.overallScore === null,
  );
  for (const s of broken) {
    // Repaired under the rules the session was scored with, never today's.
    const overallScore = overallFromEight(s.progress!.scores, unscorableMetrics(s.metrics), {
      version: s.progress!.scoreVersion ?? 1,
    });
    if (overallScore === null) continue;
    const xpEarned = xpForScore(overallScore) + (s.progress!.wordOfDayUsed ? WORD_OF_DAY_BONUS : 0);
    await db.sessions.update(s.id!, {
      progress: { ...s.progress!, overallScore, xpEarned },
      scores: { ...s.scores, overall: overallScore },
    });
  }
  if (broken.length > 0) await recomputeProgress();
  return broken.length;
}

export async function getProgressState(): Promise<ProgressState> {
  return (await db.progress.get("main")) ?? (await recomputeProgress());
}

/**
 * Distinct local dates that have at least one completed daily-path session.
 *
 * Future dates are dropped. A phone that boots with a bogus clock before NTP
 * syncs (common after a flat battery) writes one, and it would otherwise count
 * forever — permanently shifting the "Day N" label and the difficulty tier.
 */
export async function completedDailyDates(): Promise<string[]> {
  const daily = await db.sessions.where("kind").equals("daily").toArray();
  const today = todayISO();
  return [...new Set(daily.map((s) => s.dateISO))].filter((d) => d <= today).sort();
}

/**
 * Every distinct local date with any session, newest first.
 *
 * Reads the dateISO index directly rather than pulling whole rows: the old
 * toArray() deserialized every transcript and segment array (hundreds of
 * objects per session) just to collect a set of date strings — and ran twice
 * per write, on every screen, because HeaderStats is mounted app-wide.
 */
async function sessionDatesDesc(): Promise<string[]> {
  const keys = (await db.sessions.orderBy("dateISO").uniqueKeys()) as string[];
  const today = todayISO();
  return keys.filter((d) => d <= today).reverse();
}

/**
 * The user's current position on the path. One daily challenge per calendar
 * day; missed days don't skip content — the path waits.
 * Returns the day to practice today and whether today is already done.
 */
export async function dailyPathState(): Promise<{ day: number; doneToday: boolean }> {
  const dates = await completedDailyDates();
  const today = todayISO();
  const doneToday = dates.includes(today);
  const day = doneToday ? dates.length : dates.length + 1;
  return { day, doneToday };
}

/**
 * How long after the last take a time-zone jump may still be forgiven. Flying
 * LAX→NRT skips a local date while only ~14 hours of wall time pass.
 */
const STREAK_GRACE_MS = 44 * 60 * 60 * 1000;

/** The calendar date `ms` falls on for a clock at `offsetMin` (getTimezoneOffset sign). */
function dateAtOffset(ms: number, offsetMin: number): string {
  const d = new Date(ms - offsetMin * 60_000);
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${d.getUTCFullYear()}-${m}-${day}`;
}

/** The ISO date one calendar day before `iso`. */
function dayBefore(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() - 1);
  return todayISO(d);
}

/** Consecutive calendar days (ending at the most recent practice) with any session. */
export async function currentStreak(): Promise<number> {
  const dates = await sessionDatesDesc();
  if (dates.length === 0) return 0;
  const seen = new Set(dates);

  const today = todayISO();
  const newest = dates[0];

  let cursor: Date;
  if (seen.has(today)) {
    cursor = new Date();
  } else if (newest === dayBefore(today)) {
    // Not practised yet today: the streak is still alive until midnight.
    cursor = new Date(`${newest}T12:00:00`);
  } else {
    // A two-date gap is a missed day — unless the clock's time zone moved.
    // A wall-clock window alone used to forgive any missed day whenever the
    // last take was late in the evening: practise Sunday 22:00, skip Monday,
    // and Tuesday morning still showed the streak — which then dropped to 1
    // the moment you practised. So the grace now needs evidence of travel:
    // judged on the clock the last take was recorded under, was it only
    // yesterday?
    const last = await db.sessions.orderBy("startedAt").last();
    const offset = last?.tzOffset;
    const elapsed = last ? Date.now() - last.startedAt : Infinity;
    const travelled = typeof offset === "number" && offset !== new Date().getTimezoneOffset();
    if (!last || !travelled || !(elapsed >= 0 && elapsed <= STREAK_GRACE_MS)) return 0;
    const thereToday = dateAtOffset(Date.now(), offset);
    const thereLast = dateAtOffset(last.startedAt, offset);
    if (thereLast !== thereToday && thereLast !== dayBefore(thereToday)) return 0;
    cursor = new Date(`${newest}T12:00:00`);
  }

  let streak = 0;
  // setDate on local calendar fields, never now - 86400000: in a timezone that
  // skips midnight on a DST boundary the arithmetic version silently eats a day.
  while (seen.has(todayISO(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
