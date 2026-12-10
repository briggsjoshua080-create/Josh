export type Lang = "en" | "de";

export interface Bilingual {
  en: string;
  de: string;
}

/** One finalized speech-recognition result with its arrival time (ms since recording start). */
export interface SpeechSegment {
  text: string;
  t: number;
}

export interface PauseEvent {
  atMs: number;
  durationMs: number;
}

/**
 * One row per ~50 ms of microphone signal: level in dB and, for voiced frames,
 * pitch in semitones (null otherwise). Kept in memory while a take is being
 * made and reduced to VocalMetrics; never stored with the session, never sent.
 */
export interface AudioTrace {
  tMs: number[];
  db: number[];
  st: (number | null)[];
}

/** What the app measures from the audio. Numbers only. */
export interface VocalMetrics {
  /** Spread of pitch in semitones around the speaker's own centre. */
  pitchSdSt: number;
  /** 10th to 90th percentile pitch span, semitones. */
  pitchRangeSt: number;
  /** Spread of loudness over speaking frames, dB. */
  volumeSdDb: number;
  voicedSec: number;
  pauses: {
    count: number;
    perMin: number;
    medianMs: number | null;
    /** Pauses of two seconds or more. */
    over2s: number;
    /** Share (0–1) of pauses sitting at a sentence boundary; null when not measurable. */
    atBoundaryShare: number | null;
  };
  /** 0–100, from pitch and volume variation against bands. */
  varietyScore: number;
  /** 0–100, how well-placed and well-sized the pauses were. */
  pauseScore: number;
}

export interface Metrics {
  durationSec: number;
  /**
   * Seconds from the first word heard to the last, when that window was used
   * for wpm and the per-minute rates (absent on older sessions, and when the
   * window was unknown or implausibly short — the whole recording was used).
   */
  speakingSec?: number;
  wordCount: number;
  wpm: number;
  fillers: {
    total: number;
    perMin: number;
    counts: Record<string, number>;
  };
  repetitions: {
    count: number;
    examples: string[];
  };
  pauses: {
    count: number;
    longestMs: number;
  };
  /**
   * Longest unbroken stretch of speech in seconds, from pause timing.
   * Optional: absent on sessions recorded before the progression system.
   */
  cleanSpeechSec?: number;
  vocab: {
    unique: number;
    ttr: number;
    avgWordLen: number;
  };
  /**
   * @deprecated Loudness is no longer measured (browsers apply automatic gain
   * control, so it mostly reflected mic distance). Present only on sessions
   * recorded before it was dropped; nothing reads it.
   */
  volume?: { mean: number; std: number; score: number } | null;
  /**
   * Hedge words ("I think", "maybe", …) counted on-device; they temper the
   * AI's Confidence score. Optional: absent on sessions recorded before the
   * progression system existed.
   */
  hedges?: { total: number; perMin: number; counts: Record<string, number> };
  /**
   * Softeners ("just", "sorry", "nur", "tut mir leid", …) counted on-device in
   * a weakening position only. Charged to Confidence, never to fillers or
   * hedges. Absent on sessions recorded before scoreVersion 2.
   */
  softeners?: { total: number; perMin: number; counts: Record<string, number> };
  /**
   * True when the transcript came (even partly) from the typed fallback rather
   * than from speech. Pace is meaningless then — typing forty words takes about
   * a minute, which reads as ~40 wpm and floors the pace score — so it must not
   * be scored or averaged into the speaking profile.
   */
  typed?: boolean;
  /**
   * Measured from the audio on the device (absent for typed answers, when the
   * microphone could not be analysed, and on older sessions).
   */
  vocal?: VocalMetrics;
  /** Words-per-minute band score alone, when paceScore blends in pause quality. */
  paceWpmScore?: number;
  /** Deterministic 0–100 scores computed client-side. */
  paceScore: number;
  fillerScore: number;
  fluencyScore: number;
}

/* ————— The scored metrics (progression system) ————— */

/**
 * Every metric a session can score, grouped as the radar draws them: Delivery
 * first (how it sounded), then Content (what was said). The type is still
 * called EightScores because it was eight metrics when it was named.
 */
export const METRIC_KEYS = [
  "pace",
  "fluency",
  "confidence",
  "vocalVariety",
  "clarity",
  "message",
  "structure",
  "conciseness",
  "wordPower",
  "engagement",
  "audienceFocus",
] as const;

export type MetricKey = (typeof METRIC_KEYS)[number];

/**
 * The metrics Claude judges (through the rubric); the other one, pace, is
 * measured on-device. A test keeps this equal to RUBRIC_METRICS in
 * server/rubric.ts.
 */
export const AI_JUDGED_KEYS = [
  "fluency",
  "confidence",
  "clarity",
  "message",
  "structure",
  "conciseness",
  "wordPower",
  "engagement",
  "audienceFocus",
] as const satisfies readonly MetricKey[];

/**
 * The eight metrics of scoreVersion 1. Sessions stored before the content
 * upgrade only ever had these, and keep being read as eight.
 */
export const LEGACY_METRIC_KEYS = [
  "clarity",
  "confidence",
  "structure",
  "pace",
  "fluency",
  "wordPower",
  "conciseness",
  "engagement",
] as const satisfies readonly MetricKey[];

/** The metrics scoreVersion 1 never had; absent from older sessions' scores. */
export const NEWER_METRICS = METRIC_KEYS.filter((k) => !LEGACY_METRIC_KEYS.includes(k as never));

/**
 * 0–100 per metric; null when it couldn't be scored (offline: only
 * pace/fluency). A session stored under scoreVersion 1 simply has no entry for
 * the newer metrics — read it through `scoreOf`, never `scores[key]` directly.
 */
export type EightScores = Record<MetricKey, number | null>;

/** A stored score, with "never measured" (missing key) read as null. */
export function scoreOf(scores: Partial<Record<MetricKey, number | null>>, key: MetricKey): number | null {
  return scores[key] ?? null;
}

/** One yes/no rubric check: the quote comes first, the verdict second. */
export interface RubricCheck {
  /** Verbatim transcript snippet (under 15 words) the verdict rests on. */
  evidence: string;
  pass: boolean;
}

/** Check id → verdict, per Claude-judged metric (see server/rubric.ts). */
export type RubricResult = Record<string, RubricCheck>;

/** Structured coaching report returned by /api/feedback (see server/coach.ts). */
export interface AiReport {
  /**
   * 0–100 per Claude-judged metric. From scoreVersion 2 on these are derived
   * from `rubric` by the server (share of passed checks), never typed in by
   * the model; pace is never in here (it is measured on-device).
   */
  scores: Partial<Record<MetricKey, number>>;
  /** Exactly one coach sentence per metric (older reports: the original eight). */
  oneLiners: Partial<Record<MetricKey, string>>;
  /** Which scoring rules produced `scores`. Absent = 1, the holistic 0–100 scores. */
  scoreVersion?: number;
  /** The yes/no checks behind each Claude-judged score (scoreVersion 2). */
  rubric?: Partial<Record<MetricKey, RubricResult>>;
  /** One concrete 60-second exercise tied to improvements[0] (scoreVersion 2). */
  drill?: string;
  /** The one thing the speaker did best, with a brief supporting detail. */
  whatWorked?: { point: string; detail: string }[];
  /** Exactly 2 improvements, ranked by impact: one-sentence issue + concrete step. */
  improvements?: { issue: string; action: string }[];
  /** @deprecated dropped when the report was shortened; present on old stored reports. */
  strongWords?: { word: string; note: string }[];
  /** Rhetorical/stylistic techniques found in the transcript, with effect notes. */
  stylisticDevices?: { device: string; note: string }[];
  /** @deprecated pre-redesign field; present only on old stored reports. */
  strongestLine?: { quote: string; why: string };
  tighten: { quote: string; rewrite: string };
  /** @deprecated pre-redesign field; present only on old stored reports. */
  powerWords?: { word: string; count: number }[];
  /** @deprecated pre-redesign field; present only on old stored reports. */
  weakWords?: { word: string; count: number }[];
  /** Words the transcription likely garbled — proxy for articulation trouble. */
  hardToCatch: string[];
  cleanSpeechSeconds: number;
  articulation: number;
  confidenceLabel: string;
  confidenceNote: string;
  /** AI's guess; the client always prefers the on-device series from segments. */
  wpmOverTime: number[];
  /**
   * One sentence on whether the top fix from the previous session showed up in
   * this one. Empty when there was no history; absent on older stored reports.
   */
  progressNote?: string;
}

/** Per-speech progression record, written once analysis is complete. */
export interface SpeechProgress {
  scores: EightScores;
  /** The weighted overall (see progression.ts); null while analysis is pending (offline). */
  overallScore: number | null;
  xpEarned: number;
  wordOfDayUsed: boolean;
  wpm: number;
  /** True until a full AI analysis completes — no partial XP is awarded. */
  xpPending: boolean;
  /**
   * Which scoring rules produced `scores` and `overallScore`. Absent = 1 (equal
   * mean of eight metrics). Old sessions keep their old numbers; they are never
   * recomputed under newer rules.
   */
  scoreVersion?: number;
  /** XP paid on top of the quadratic base; each is already part of xpEarned. */
  bonuses?: { improvement?: number; daily?: number };
}

export interface AiRewrite {
  original: string;
  better: string;
  why: string;
}

export interface AiTip {
  title: string;
  detail: string;
}

/** One AI-judged rhetorical dimension: a score, an observation, and a fix. */
export interface AiCategory {
  score: number;
  note: string;
  /** One concrete, actionable improvement for next time. */
  improve: string;
}

export interface AiFeedback {
  eloquence: AiCategory;
  structure: AiCategory;
  stylistic: AiCategory;
  comprehensiveness: AiCategory;
  logic: AiCategory;
  phrasing: AiCategory & { rewrites: AiRewrite[] };
  professionalism: AiCategory & { flags: string[] };
  paceNote: string;
  fillerNote: string;
  fluencyNote: string;
  summary: string;
  strengths: string[];
  tips: AiTip[];
  wordOfDay?: { used: boolean; comment: string };
  source: "claude" | "offline";
}

export interface Scores {
  /** null for a typed session, which has no speaking tempo (see Metrics.typed). */
  pace: number | null;
  /** @deprecated Loudness is no longer scored; present only on older stored sessions. */
  volume?: number | null;
  fillers: number;
  fluency: number;
  eloquence: number | null;
  structure: number | null;
  stylistic: number | null;
  comprehensiveness: number | null;
  logic: number | null;
  phrasing: number | null;
  professionalism: number | null;
  overall: number;
}

export interface Session {
  id?: number;
  kind: "daily" | "scenario";
  refId: string;
  day?: number;
  lang: Lang;
  /** Local calendar date yyyy-mm-dd (streak + daily-path anchor). */
  dateISO: string;
  startedAt: number;
  /**
   * Date.getTimezoneOffset() when the take started (minutes, positive west of
   * UTC). Lets the streak tell a time-zone jump from a genuinely missed day.
   * Absent on sessions saved before it existed.
   */
  tzOffset?: number;
  durationSec: number;
  transcript: string;
  segments: SpeechSegment[];
  metrics: Metrics;
  ai: AiFeedback | null;
  scores: Scores;
  /** Structured 8-metric coaching report (null until analysis completes). */
  report?: AiReport | null;
  /** Progression record (absent on sessions from before the XP system). */
  progress?: SpeechProgress;
  promptTitle: string;
  promptText: string;
  wordOfDay?: string;
}

/**
 * The word of the day, drawn at random and pinned to a calendar date. Stores
 * the slot index rather than the word itself so the pick survives a language
 * switch — EN and DE are index-aligned.
 */
export interface DailyPick {
  dateISO: string;
  wordIndex: number;
  pickedAt: number;
}

/**
 * The daily-challenge scenario drawn at random and pinned to a calendar date,
 * mirroring DailyPick. Keeps Today.tsx and Session.tsx in agreement on the
 * same scenario for the same date (reload, relaunch, language switch).
 */
/**
 * A "communication insight" the user ticked off as read/practised on the Today
 * screen. One row per tip per calendar day (id = `${dateISO}|${tipIndex}`);
 * the row's presence is the 10 XP — it is summed in, never stored as a total.
 */
export interface TipCheck {
  id: string;
  dateISO: string;
  checkedAt: number;
}

export interface DailyScenarioPick {
  dateISO: string;
  scenarioId: string;
  pickedAt: number;
}

export type CategoryId =
  | "business"
  | "interview"
  | "storytelling"
  | "occasions"
  | "difficult"
  | "debate"
  | "persuasion"
  | "smalltalk"
  | "crisis"
  | "ted";

export interface Scenario {
  id: string;
  category: CategoryId;
  title: Bilingual;
  prompt: Bilingual;
  difficulty: 1 | 2 | 3;
  targetSec: [number, number];
}

export interface WordEntry {
  word: string;
  pos: string;
  pronunciation: string;
  definition: string;
  example: string;
}

function mean(xs: number[]): number {
  return xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0;
}

/**
 * The overall grade is the plain average of the headline dimensions the user
 * sees (pace, eloquence, structure, stylistic devices, comprehensiveness,
 * logic). Deterministic delivery details (fillers, fluency)
 * and the AI's phrasing/professionalism notes stay as supporting sections and
 * don't sway the headline. Categories that couldn't be scored drop out of the
 * average rather than counting as zero.
 */
export function blendScores(m: Metrics, ai: AiFeedback | null): Scores {
  // Typed sessions have no pace to report (see Metrics.typed).
  const pace = m.typed ? null : m.paceScore;
  const base = {
    pace,
    fillers: m.fillerScore,
    fluency: m.fluencyScore,
  };

  if (!ai || ai.source === "offline") {
    // Without AI coaching, grade on the deterministic delivery signals only.
    const overall = mean([
      ...(pace !== null ? [pace] : []),
      m.fillerScore,
      m.fluencyScore,
    ]);
    return {
      ...base,
      eloquence: null,
      structure: null,
      stylistic: null,
      comprehensiveness: null,
      logic: null,
      phrasing: null,
      professionalism: null,
      overall,
    };
  }

  const headline = [
    ...(pace !== null ? [pace] : []),
    ai.eloquence.score,
    ai.structure.score,
    ai.stylistic.score,
    ai.comprehensiveness.score,
    ai.logic.score,
  ];
  return {
    ...base,
    eloquence: ai.eloquence.score,
    structure: ai.structure.score,
    stylistic: ai.stylistic.score,
    comprehensiveness: ai.comprehensiveness.score,
    logic: ai.logic.score,
    phrasing: ai.phrasing.score,
    professionalism: ai.professionalism.score,
    overall: mean(headline),
  };
}
