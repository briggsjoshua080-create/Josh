import type { AiReport, EightScores, Metrics, MetricKey, Session } from "./types";
import { METRIC_KEYS } from "./types";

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

/**
 * Blend the 8 metric scores from on-device metrics + the AI report.
 * On-device numbers win for Pace and weigh heaviest for Fluency; the
 * on-device hedge count tempers the AI's Confidence. Without a report only
 * Pace and Fluency can be scored — everything else stays null (pending).
 */
export function computeEight(m: Metrics, report: AiReport | null): EightScores {
  // A typed transcript has no speaking tempo to score; leaving it in would
  // average typing speed into the user's long-run speaking profile.
  const pace = m.typed ? null : m.paceScore;
  const fluencyOnDevice = Math.round((m.fillerScore + m.fluencyScore) / 2);
  const fluency = report
    ? clamp(0.7 * fluencyOnDevice + 0.3 * report.scores.fluency)
    : fluencyOnDevice;

  if (!report) {
    return {
      clarity: null,
      confidence: null,
      structure: null,
      pace,
      fluency,
      wordPower: null,
      conciseness: null,
      engagement: null,
    };
  }

  const hedgePenalty = Math.min(20, Math.round((m.hedges?.perMin ?? 0) * 3));
  return {
    clarity: clamp(report.scores.clarity),
    confidence: clamp(report.scores.confidence - hedgePenalty),
    structure: clamp(report.scores.structure),
    pace,
    fluency,
    wordPower: clamp(report.scores.wordPower),
    conciseness: clamp(report.scores.conciseness),
    engagement: clamp(report.scores.engagement),
  };
}

/**
 * The metrics a session can never score, whatever the coach says. A typed
 * transcript has no speaking tempo, so its pace stays null for good.
 */
export function unscorableMetrics(m: Pick<Metrics, "typed">): MetricKey[] {
  return m.typed ? ["pace"] : [];
}

/**
 * round(mean of the scored metrics); null while any scorable metric is still
 * pending. `unscorable` names metrics that can never be scored for this
 * session — without it a typed take (pace is always null) never got an
 * overall score, and so never earned XP.
 */
export function overallFromEight(scores: EightScores, unscorable: readonly MetricKey[] = []): number | null {
  const keys = METRIC_KEYS.filter((k) => !unscorable.includes(k));
  const values = keys.map((k) => scores[k]);
  if (values.length === 0 || values.some((v) => v === null)) return null;
  return Math.round((values as number[]).reduce((a, b) => a + b, 0) / values.length);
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
    const values = history.map((h) => h[key]).filter((v): v is number => v !== null);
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

const ROLLING_WINDOW = 10;

function windowMean(history: EightScores[], key: MetricKey): number | null {
  const values = history
    .slice(-ROLLING_WINDOW)
    .map((h) => h[key])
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
