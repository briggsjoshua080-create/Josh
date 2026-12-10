import type { AiReport, CategoryId, EightScores, Metrics, MetricKey, Session } from "./types";
import { LEGACY_METRIC_KEYS, METRIC_KEYS, scoreOf } from "./types";

/**
 * The progression system: XP, ranks, and the rolling 8-metric stats.
 * The rank table lives here — tune thresholds and names in one place.
 */

export interface Rank {
  level: number;
  name: { en: string; de: string };
  /** Cumulative XP required to REACH this rank. */
  xp: number;
}

export const RANKS: readonly Rank[] = [
  // Every name must read as a step up from the one before. Level 2 used to be
  // "Beginner", so the first goal shown was "310 XP to Beginner" — as if the
  // user were currently below a beginner.
  { level: 1, name: { en: "First words", de: "Erste Worte" }, xp: 0 },
  { level: 2, name: { en: "Finding your voice", de: "Stimme finden" }, xp: 500 },
  { level: 3, name: { en: "Developing", de: "Im Aufbau" }, xp: 1_250 },
  { level: 4, name: { en: "Competent", de: "Solide" }, xp: 2_375 },
  { level: 5, name: { en: "Proficient", de: "Sicher" }, xp: 4_065 },
  { level: 6, name: { en: "Skilled", de: "Gekonnt" }, xp: 6_595 },
  { level: 7, name: { en: "Polished", de: "Geschliffen" }, xp: 10_395 },
  { level: 8, name: { en: "Compelling", de: "Mitreißend" }, xp: 16_095 },
  { level: 9, name: { en: "Masterful", de: "Meisterhaft" }, xp: 24_640 },
  { level: 10, name: { en: "Orator", de: "Orator" }, xp: 37_460 },
] as const;

export const WORD_OF_DAY_BONUS = 20;

/** XP for ticking off one of the day's communication insights (3 per day). */
export const TIP_CHECK_XP = 10;

/**
 * Which scoring rules a new session is scored under. 1 = the original equal
 * mean of eight metrics; 2 = Delivery/Content weighting over ten metrics with
 * rubric-derived AI scores. Stored on every report and progress record; a
 * session keeps the version it was scored under and is never recomputed.
 * server/coach.ts keeps a matching SCORE_VERSION (a test holds them equal).
 */
export const SCORE_VERSION = 2;

/**
 * Delivery = how it sounded; Content = what was said. Listeners forgive a rough
 * delivery far more readily than a muddled message, so Content carries more of
 * the overall. Vocal variety is a Delivery metric but only exists for spoken takes
 * whose microphone could be analysed; otherwise it is left out of the average.
 */
export const DELIVERY_KEYS: readonly MetricKey[] = ["pace", "fluency", "confidence", "vocalVariety"];
export const CONTENT_KEYS: readonly MetricKey[] = METRIC_KEYS.filter((k) => !DELIVERY_KEYS.includes(k));

/** Delivery's share of the overall; Content gets the rest (0.6 by default). */
export const DELIVERY_WEIGHT = 0.4;

/**
 * Per-category override of DELIVERY_WEIGHT. An argument or a pitch is won on
 * what it says, so these lean further on Content. Add a category to tune it.
 */
export const DELIVERY_WEIGHT_BY_CATEGORY: Partial<Record<CategoryId, number>> = {
  persuasion: 0.3,
  debate: 0.3,
};

/** Hedge words cost Confidence up to this many points (unchanged since v1). */
export const HEDGE_PENALTY_MAX = 20;
/** Points per hedge per minute of speaking (unchanged since v1). */
export const HEDGE_PENALTY_PER_MIN = 3;
/**
 * Softeners ("just", "sorry", "nur") are a weaker signal than hedges: the same
 * word is often innocent, so the charge is small and capped low.
 */
export const SOFTENER_PENALTY_MAX = 10;
export const SOFTENER_PENALTY_PER_MIN = 2;

/** Sessions in the rolling average (Progress letter and per-metric trends). */
export const ROLLING_WINDOW = 10;

/** On-device fluency vs the AI's fluency check, 70/30 (unchanged since v1). */
export const FLUENCY_ON_DEVICE_WEIGHT = 0.7;

/**
 * "Recent form" is the average of the last RECENT_WINDOW scored sessions under
 * the current scoring rules. It needs at least RECENT_MIN of them: one earlier
 * session is a coin-flip, not a baseline. Both the trend under the grade and
 * the improvement bonus read it, so they can never disagree.
 */
export const RECENT_WINDOW = 3;
export const RECENT_MIN = 2;

/**
 * Improvement bonus: this speech scored at least IMPROVEMENT_MIN_GAIN points
 * above recent form. Paid at most once per calendar day, so it cannot be
 * farmed by recording many takes.
 */
export const IMPROVEMENT_MIN_GAIN = 3;
export const IMPROVEMENT_BONUS_XP = 30;

/** Daily practice bonus: the first analysed speech of each calendar day. */
export const DAILY_PRACTICE_BONUS_XP = 15;

/** Per-speech XP: quadratic so great speeches feel earned (100→1000, 80→640, 40→160). */
export function xpForScore(overallScore: number): number {
  return Math.round((overallScore * overallScore) / 10);
}

export interface LevelState {
  level: number;
  rank: Rank;
  nextRank: Rank | null;
  /** XP still missing to the next rank; 0 at max rank. */
  xpToNext: number;
  /** 0–1 progress through the current rank's span (1 at max rank). */
  progress: number;
}

export function levelForXp(cumulativeXp: number): LevelState {
  const xp = Math.max(0, cumulativeXp);
  let rank = RANKS[0];
  for (const r of RANKS) if (xp >= r.xp) rank = r;
  const nextRank = RANKS.find((r) => r.level === rank.level + 1) ?? null;
  const xpToNext = nextRank ? nextRank.xp - xp : 0;
  const span = nextRank ? nextRank.xp - rank.xp : 1;
  const progress = nextRank ? Math.min(1, (xp - rank.xp) / span) : 1;
  return { level: rank.level, rank, nextRank, xpToNext, progress };
}

function clamp(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)));
}

/** A rubric-derived score from the report, clamped; null when the report has none. */
function reportScore(report: AiReport, key: MetricKey): number | null {
  const v = report.scores[key];
  return typeof v === "number" ? clamp(v) : null;
}

/**
 * Blend the metric scores from on-device metrics + the AI report.
 * On-device numbers win for Pace and weigh heaviest for Fluency; the
 * on-device hedge and softener counts temper the AI's Confidence. Without a
 * report only Pace and Fluency can be scored — everything else stays null
 * (pending).
 */
export function computeEight(m: Metrics, report: AiReport | null): EightScores {
  // A typed transcript has no speaking tempo to score; leaving it in would
  // average typing speed into the user's long-run speaking profile.
  const pace = m.typed ? null : m.paceScore;
  const fluencyOnDevice = Math.round((m.fillerScore + m.fluencyScore) / 2);
  // Measured on the device from the audio; no report needed, so it is known offline.
  const vocalVariety = m.typed || !m.vocal ? null : clamp(m.vocal.varietyScore);
  const aiFluency = report ? reportScore(report, "fluency") : null;
  const fluency =
    aiFluency !== null
      ? clamp(FLUENCY_ON_DEVICE_WEIGHT * fluencyOnDevice + (1 - FLUENCY_ON_DEVICE_WEIGHT) * aiFluency)
      : fluencyOnDevice;

  if (!report) {
    return {
      pace,
      fluency,
      vocalVariety,
      confidence: null,
      clarity: null,
      message: null,
      structure: null,
      conciseness: null,
      wordPower: null,
      engagement: null,
      audienceFocus: null,
    };
  }

  const hedgePenalty = Math.min(HEDGE_PENALTY_MAX, Math.round((m.hedges?.perMin ?? 0) * HEDGE_PENALTY_PER_MIN));
  const softenerPenalty = Math.min(
    SOFTENER_PENALTY_MAX,
    Math.round((m.softeners?.perMin ?? 0) * SOFTENER_PENALTY_PER_MIN),
  );
  const aiConfidence = reportScore(report, "confidence");
  return {
    pace,
    fluency,
    vocalVariety,
    confidence: aiConfidence === null ? null : clamp(aiConfidence - hedgePenalty - softenerPenalty),
    clarity: reportScore(report, "clarity"),
    message: reportScore(report, "message"),
    structure: reportScore(report, "structure"),
    conciseness: reportScore(report, "conciseness"),
    wordPower: reportScore(report, "wordPower"),
    engagement: reportScore(report, "engagement"),
    audienceFocus: reportScore(report, "audienceFocus"),
  };
}

/**
 * The metrics a session can never score, whatever the coach says. A typed
 * transcript has no speaking tempo and no voice, so pace and vocal variety stay
 * null for good; a spoken take whose microphone could not be analysed has no
 * vocal variety. They drop out of the average rather than count as zero.
 */
export function unscorableMetrics(m: Pick<Metrics, "typed" | "vocal">): MetricKey[] {
  if (m.typed) return ["pace", "vocalVariety"];
  return m.vocal ? [] : ["vocalVariety"];
}

/** Delivery's share of the overall for a scenario category. */
export function deliveryWeightFor(category?: CategoryId): number {
  return (category && DELIVERY_WEIGHT_BY_CATEGORY[category]) || DELIVERY_WEIGHT;
}

function mean(values: number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export interface OverallOptions {
  /** Scoring rules the scores were produced under; absent = 1 (legacy). */
  version?: number;
  /** The scenario's category, for a per-category Delivery/Content split. */
  category?: CategoryId;
}

/**
 * The overall score; null while any scorable metric is still pending.
 * `unscorable` names metrics that can never be scored for this session —
 * without it a typed take (pace is always null) never got an overall score,
 * and so never earned XP.
 *
 * Version 2 (default): 0.4 × mean(Delivery) + 0.6 × mean(Content), rounded.
 * A group averages only the metrics that exist for the session, so a typed
 * take's Delivery is fluency and confidence alone. Version 1 (older
 * sessions): the plain mean of the original eight, unchanged.
 */
export function overallFromEight(
  scores: EightScores,
  unscorable: readonly MetricKey[] = [],
  opts: OverallOptions = {},
): number | null {
  const version = opts.version ?? SCORE_VERSION;
  if (version < 2) {
    const values = LEGACY_METRIC_KEYS.filter((k) => !unscorable.includes(k)).map((k) => scoreOf(scores, k));
    if (values.length === 0 || values.some((v) => v === null)) return null;
    return Math.round(mean(values as number[]));
  }

  const keys = METRIC_KEYS.filter((k) => !unscorable.includes(k));
  const read = (group: readonly MetricKey[]) => keys.filter((k) => group.includes(k)).map((k) => scoreOf(scores, k));
  const delivery = read(DELIVERY_KEYS);
  const content = read(CONTENT_KEYS);
  const all = [...delivery, ...content];
  if (all.length === 0 || all.some((v) => v === null)) return null;
  if (delivery.length === 0) return Math.round(mean(content as number[]));
  if (content.length === 0) return Math.round(mean(delivery as number[]));
  const wD = deliveryWeightFor(opts.category);
  return Math.round(wD * mean(delivery as number[]) + (1 - wD) * mean(content as number[]));
}

/** What one scored session contributes to "recent form" and the daily caps. */
export interface ScoredRef {
  id?: number;
  startedAt: number;
  dateISO: string;
  overall: number;
  version: number;
  bonuses?: { improvement?: number; daily?: number };
}

/** The scored sessions (analysis complete, overall known) in a form XP can read. */
export function scoredRefs(sessions: Session[]): ScoredRef[] {
  const out: ScoredRef[] = [];
  for (const s of sessions) {
    const p = s.progress;
    if (!p || p.xpPending || p.overallScore === null) continue;
    out.push({
      id: s.id,
      startedAt: s.startedAt,
      dateISO: s.dateISO,
      overall: p.overallScore,
      version: p.scoreVersion ?? 1,
      bonuses: p.bonuses,
    });
  }
  return out;
}

/**
 * Recent form before a given session: the mean overall of the last
 * RECENT_WINDOW scored sessions under the CURRENT scoring rules. Older
 * sessions are on a different scale and are never mixed in. Null with fewer
 * than RECENT_MIN of them.
 */
export function recentForm(others: ScoredRef[], before: { startedAt: number; id?: number }): { average: number; count: number } | null {
  const recent = others
    .filter((o) => o.version === SCORE_VERSION && o.startedAt < before.startedAt && o.id !== before.id)
    .sort((a, b) => b.startedAt - a.startedAt)
    .slice(0, RECENT_WINDOW);
  if (recent.length < RECENT_MIN) return null;
  return { average: mean(recent.map((r) => r.overall)), count: recent.length };
}

export interface XpBreakdown {
  base: number;
  wordOfDay: number;
  improvement: number;
  daily: number;
  total: number;
}

/**
 * XP for one analysed speech: round(overall² ÷ 10) plus three flat bonuses.
 * The improvement and daily bonuses look at the OTHER scored sessions of the
 * same calendar day and pay only if none of them was already paid that bonus,
 * so recording ten takes in a day earns each bonus once.
 */
export function xpBreakdown(input: {
  overall: number;
  wordOfDayUsed: boolean;
  session: { startedAt: number; dateISO: string; id?: number };
  others: ScoredRef[];
}): XpBreakdown {
  const { overall, session, others } = input;
  const sameDay = others.filter((o) => o.dateISO === session.dateISO && o.id !== session.id);
  const base = xpForScore(overall);
  const wordOfDay = input.wordOfDayUsed ? WORD_OF_DAY_BONUS : 0;

  const form = recentForm(others, session);
  const improved = form !== null && overall >= form.average + IMPROVEMENT_MIN_GAIN;
  const improvement = improved && !sameDay.some((o) => (o.bonuses?.improvement ?? 0) > 0) ? IMPROVEMENT_BONUS_XP : 0;
  const daily = sameDay.some((o) => (o.bonuses?.daily ?? 0) > 0) ? 0 : DAILY_PRACTICE_BONUS_XP;

  return { base, wordOfDay, improvement, daily, total: base + wordOfDay + improvement + daily };
}

/**
 * How this speech compares with recent form, for the line under the grade.
 * `delta` is whole points; null while there are too few comparable sessions.
 */
export function trendVsRecent(
  overall: number,
  others: ScoredRef[],
  session: { startedAt: number; id?: number },
): { delta: number; count: number } | null {
  const form = recentForm(others, session);
  return form ? { delta: Math.round(overall - form.average), count: form.count } : null;
}

/** Mean of the last `ROLLING_WINDOW` overalls (all, if fewer) — the grade on Progress. */
export function rollingOverall(overalls: number[]): number | null {
  const window = overalls.slice(-ROLLING_WINDOW);
  return window.length === 0 ? null : Math.round(mean(window));
}

/**
 * Per-metric mean across every scored speech — the solid polygon on the
 * Progress radar. A metric drops out of its own average when it wasn't
 * scored rather than counting as zero (same rule as blendScores); a metric
 * nobody ever scored stays null so the radar can show it as unknown.
 */
export function averageEight(history: EightScores[]): EightScores {
  const averages = {} as EightScores;
  for (const key of METRIC_KEYS) {
    const values = history.map((h) => scoreOf(h, key)).filter((v): v is number => v !== null);
    averages[key] = values.length === 0 ? null : Math.round(values.reduce((a, b) => a + b, 0) / values.length);
  }
  return averages;
}

export interface RollingStats {
  /** Rolling mean per metric over the last 10 scored speeches (or all, if fewer). */
  averages: Record<MetricKey, number | null>;
  /** Current rolling mean minus the previous one, rounded — drives the ↑/↓ arrows. */
  trends: Record<MetricKey, number>;
}


function windowMean(history: EightScores[], key: MetricKey): number | null {
  const values = history
    .slice(-ROLLING_WINDOW)
    .map((h) => scoreOf(h, key))
    .filter((v): v is number => v !== null);
  if (values.length === 0) return null;
  return Math.round(values.reduce((a, b) => a + b, 0) / values.length);
}

/** `history` is fully-scored speeches, oldest → newest. */
export function rollingStats(history: EightScores[]): RollingStats {
  const averages = {} as Record<MetricKey, number | null>;
  const trends = {} as Record<MetricKey, number>;
  const previous = history.slice(0, -1);
  for (const key of METRIC_KEYS) {
    const now = windowMean(history, key);
    const before = windowMean(previous, key);
    averages[key] = now;
    trends[key] = now !== null && before !== null ? now - before : 0;
  }
  return { averages, trends };
}

/** Aggregate progression state, recomputed from sessions (idempotent, no drift). */
export interface ProgressState {
  id: "main";
  cumulativeXp: number;
  level: number;
  statAverages: Record<MetricKey, number | null>;
  statTrends: Record<MetricKey, number>;
  updatedAt: number;
}

export function progressFromSessions(sessions: Session[], bonusXp = 0): ProgressState {
  const scored = sessions
    .filter((s) => s.progress && !s.progress.xpPending)
    .sort((a, b) => a.startedAt - b.startedAt);
  const cumulativeXp = scored.reduce((sum, s) => sum + (s.progress?.xpEarned ?? 0), 0) + Math.max(0, bonusXp);
  const { averages, trends } = rollingStats(scored.map((s) => s.progress!.scores));
  return {
    id: "main",
    cumulativeXp,
    level: levelForXp(cumulativeXp).level,
    statAverages: averages,
    statTrends: trends,
    updatedAt: Date.now(),
  };
}
