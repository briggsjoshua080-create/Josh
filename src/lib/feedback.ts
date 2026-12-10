import type { AiCategory, AiFeedback, AiReport, Lang, Metrics, Session } from "./types";
import { AI_JUDGED_KEYS, METRIC_KEYS } from "./types";
import { coachingCopy, type CoachingVariants, type StringKey } from "./strings";
import { SCENARIOS } from "@/data/scenarios";

export interface CoachRequest {
  lang: Lang;
  promptTitle: string;
  promptText: string;
  transcript: string;
  durationSec: number;
  wordOfDay?: string;
  /** Category, difficulty and target length of the scenario, when it still exists. */
  scenario?: { category: string; difficulty: number; targetSec: [number, number] };
  /** The last few analysed sessions, newest first, with the fixes they produced. */
  history?: CoachHistoryItem[];
  metrics: Metrics;
}

export interface CoachHistoryItem {
  daysAgo: number;
  title: string;
  overall: number | null;
  fixes: string[];
  /** The 60-second exercise that session set, when it set one. */
  drill?: string;
}

/** Mirrors the ceilings in server/coach.ts LIMITS — a longer value would be rejected there. */
const HISTORY_ITEMS = 3;
const HISTORY_TITLE_MAX = 200;
const HISTORY_FIX_MAX = 400;
const HISTORY_DRILL_MAX = 400;
const DAY_MS = 86_400_000;

/**
 * What the coach is told about this speaker's recent work: the last three
 * sessions that were actually analysed before `current`, newest first, each
 * with the (at most two) fixes it produced. This is what lets the report say
 * whether last time's top fix was applied. Sessions without a stored report
 * carry no fixes and are skipped.
 */
export function buildCoachHistory(sessions: Session[], current: Session): CoachHistoryItem[] {
  return sessions
    .filter((s) => s.id !== current.id && s.startedAt < current.startedAt && (s.report?.improvements?.length ?? 0) > 0)
    .sort((a, b) => b.startedAt - a.startedAt)
    .slice(0, HISTORY_ITEMS)
    .map((s) => ({
      daysAgo: Math.max(0, Math.floor((current.startedAt - s.startedAt) / DAY_MS)),
      title: s.promptTitle.slice(0, HISTORY_TITLE_MAX),
      overall: s.progress?.overallScore ?? null,
      fixes: s.report!.improvements!.slice(0, 2).map((f) => `${f.issue} ${f.action}`.slice(0, HISTORY_FIX_MAX)),
      ...(s.report!.drill ? { drill: s.report!.drill.slice(0, HISTORY_DRILL_MAX) } : {}),
    }));
}

/** Target length, category and difficulty for a stored session's scenario. */
export function scenarioContext(refId: string): CoachRequest["scenario"] {
  const s = SCENARIOS.find((x) => x.id === refId);
  return s ? { category: s.category, difficulty: s.difficulty, targetSec: s.targetSec } : undefined;
}

export class CoachUnavailableError extends Error {
  /** The server's own error code (e.g. "no_key", "upstream"), when it sent one. */
  readonly detail?: string;
  constructor(reason: string, detail?: string) {
    super(reason);
    this.detail = detail;
  }
}

/**
 * Which plain-language reason explains a failed analysis. The card used to say
 * "couldn't reach your coach" for every cause, so a missing server key, a
 * dropped connection and a rejected request were indistinguishable.
 */
export function coachFailureKey(reason: string, detail?: string): StringKey {
  if (detail === "no_key") return "coachWhyNoKey";
  if (detail === "upstream") return "coachWhyUpstream";
  if (detail === "refused" || detail === "truncated" || detail === "empty" || detail === "bad_report") return "coachWhyReply";
  if (reason === "bad_json" || reason === "bad_shape") return "coachWhyReply";
  if (reason === "network") return "coachWhyNetwork";
  if (reason === "timeout" || reason === "504") return "coachWhyTimeout";
  if (reason === "403" || reason === "405") return "coachWhyBlocked";
  if (reason === "400" || reason === "413") return "coachWhyRejected";
  if (reason === "404") return "coachWhyMissing";
  return "coachWhyServer";
}

/** "503 · no_key" — the raw code, for when the plain-language reason is not enough. */
export function coachFailureCode(reason: string, detail?: string): string {
  return detail ? `${reason} · ${detail}` : reason;
}

/** Hard ceiling on one analysis round-trip — the spinner must never be infinite. */
const COACH_TIMEOUT_MS = 45_000;

/** Remove accidental markdown code fences around a JSON payload. */
function stripFences(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  return fenced ? fenced[1] : trimmed;
}

/**
 * Fetch the structured coaching report. Throws CoachUnavailableError
 * on network failure, non-OK status, timeout, or an unparseable payload —
 * callers show the offline/pending state instead of spinning forever.
 */
export async function requestReport(req: CoachRequest): Promise<AiReport> {
  let res: Response;
  try {
    res = await fetch("/api/feedback", {
      method: "POST",
      headers: { "content-type": "application/json" },
      // `volume` only exists on sessions recorded before loudness was dropped;
      // Claude's rubric never mentioned it, so it is not worth sending.
      body: JSON.stringify({ ...req, metrics: { ...req.metrics, durationSec: undefined, volume: undefined } }),
      signal: AbortSignal.timeout(COACH_TIMEOUT_MS),
    });
  } catch (err) {
    // Distinguish the two: a slow model round-trip is not a lost connection,
    // and the difference decides whether "that took too long, try again" or
    // "you appear to be offline" is the honest thing to show. Collapsing both
    // into "network" sent users to check their wifi instead of retrying.
    // Some iOS versions report our own timeout abort as AbortError, so accept both.
    const name = (err as { name?: string } | null)?.name;
    const timedOut = name === "TimeoutError" || name === "AbortError";
    throw new CoachUnavailableError(timedOut ? "timeout" : "network");
  }
  if (!res.ok) {
    // The server names its failures ({"error":"no_key"}); keep that word.
    let detail: string | undefined;
    try {
      const body = JSON.parse(await res.text()) as { error?: unknown };
      if (typeof body.error === "string") detail = body.error.slice(0, 40);
    } catch {
      /* a platform error page, not our JSON — the status alone has to do */
    }
    throw new CoachUnavailableError(String(res.status), detail);
  }

  let report: AiReport;
  try {
    report = JSON.parse(stripFences(await res.text())) as AiReport;
  } catch {
    throw new CoachUnavailableError("bad_json");
  }
  if (!isUsableReport(report)) throw new CoachUnavailableError("bad_shape");
  return report;
}

/** Coach requests still running, by session id. */
const inflight = new Map<number, Promise<AiReport>>();

/**
 * requestReport, but at most one at a time per session. Every analysis is a
 * paid model call: leaving the Feedback screen mid-analysis and coming back
 * used to start a second one while the first was still running.
 */
export function requestReportOnce(sessionId: number, req: CoachRequest): Promise<AiReport> {
  const existing = inflight.get(sessionId);
  if (existing) return existing;
  const p = requestReport(req).finally(() => inflight.delete(sessionId));
  inflight.set(sessionId, p);
  return p;
}

/**
 * Validate the fields the UI actually dereferences, not just `scores`.
 *
 * The blast radius is why this matters: the Feedback screen persists a report
 * to IndexedDB before rendering it, and short-circuits to "ready" whenever a
 * stored report exists. So one payload that satisfies a loose check but lacks
 * `tighten` is not a transient failure the retry card can clear — it renders
 * once, throws, and that session's feedback is dead permanently. Failing here
 * routes it into the existing offline/retry path instead.
 *
 * Note `typeof null === "object"`, which is why each object field is checked
 * for truthiness rather than by type alone.
 */
function isUsableReport(report: AiReport): boolean {
  if (typeof report !== "object" || report === null) return false;
  if (!report.scores || !report.oneLiners) return false;
  // Pace is measured on-device and is not in the AI's scores; every metric the
  // AI does judge must have arrived, or the reply is a failure and retried.
  if (AI_JUDGED_KEYS.some((k) => typeof report.scores[k] !== "number")) return false;
  if (METRIC_KEYS.some((k) => typeof report.oneLiners[k] !== "string")) return false;
  if (typeof report.drill !== "string" || report.drill.trim() === "") return false;

  // Dereferenced unguarded while rendering the report.
  if (!report.tighten || typeof report.tighten.quote !== "string") return false;
  if (typeof report.tighten.rewrite !== "string") return false;
  if (!Array.isArray(report.hardToCatch)) return false;
  if (typeof report.articulation !== "number") return false;
  return true;
}

export interface CategoryCoaching {
  note?: string;
  improve: string;
}

/** Pick one phrasing variant for the given language, rotated by seed. */
function pickVariant(variants: CoachingVariants, lang: Lang, seed: number): string {
  const list = variants[lang];
  return list[seed % list.length];
}

/**
 * Deterministic per-category coaching for the delivery signals the client
 * measures directly (pace, fillers, fluency). The AI writes the
 * pace/filler/fluency *notes* when online; these "improve" lines are computed
 * from the numbers so every category carries one actionable next step even
 * offline.
 *
 * Each "improve" line has 2–3 phrasings (see coachingCopy in strings.ts),
 * rotated by `variantSeed`. The default seed derives from the session's own
 * metrics, so a report reads the same on every re-render but the wording
 * varies from session to session.
 */
export function deliveryCoaching(
  m: Metrics,
  lang: Lang,
  variantSeed?: number,
): {
  pace: CategoryCoaching;
  fillers: CategoryCoaching;
  fluency: CategoryCoaching;
} {
  const seed = Math.abs(Math.round(
    variantSeed ?? m.wordCount + m.durationSec + m.fillers.total + m.wpm,
  ));
  const band = { lo: lang === "de" ? 105 : 115, hi: lang === "de" ? 155 : 165 };

  const paceImprove = pickVariant(
    m.wpm < band.lo
      ? coachingCopy.feedbackPaceSlowImprove
      : m.wpm > band.hi
        ? coachingCopy.feedbackPaceFastImprove
        : coachingCopy.feedbackPaceGoodImprove,
    lang,
    seed,
  );

  const fillersImprove = pickVariant(
    m.fillerScore >= 85 ? coachingCopy.feedbackFillersGoodImprove : coachingCopy.feedbackFillersHighImprove,
    lang,
    seed,
  );

  const fluencyImprove = pickVariant(
    m.fluencyScore >= 85 ? coachingCopy.feedbackFluencyGoodImprove : coachingCopy.feedbackFluencyLowImprove,
    lang,
    seed,
  );

  return {
    pace: { improve: paceImprove },
    fillers: { improve: fillersImprove },
    fluency: { improve: fluencyImprove },
  };
}

/**
 * Stem-tolerant check for the word of the day, handling German inflection.
 *
 * Two things this must not do. It must not over-strip: the old rule turned
 * "Eis" into "Ei", and a bare `includes` then matched "ein", "eine",
 * "einfach" — so the XP bonus fired on words the user never said, in
 * essentially any German sentence. And it must match on word boundaries rather
 * than anywhere inside a longer word.
 */
export function wordOfDayUsed(transcript: string, word: string): boolean {
  const lower = word.toLowerCase();
  // Only strip an inflection when a substantial stem remains.
  const stripped = lower.replace(/(en|e|n|s)$/u, "");
  const stem = stripped.length >= 4 ? stripped : lower;
  const escaped = stem.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Unicode-aware boundaries: \b would break on umlauts and ß.
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}\\p{L}*`, "iu").test(transcript);
}

/**
 * @deprecated Legacy offline coaching in the pre-progression AiFeedback shape.
 * The redesigned Feedback screen renders offline state from computeEight() +
 * deliveryCoaching() directly; this stays only until old stored sessions age out.
 */
export function offlineFeedback(input: {
  metrics: Metrics;
  lang: Lang;
  transcript: string;
  wordOfDay?: string;
}): AiFeedback {
  const { metrics: m, lang, transcript, wordOfDay } = input;
  const de = lang === "de";

  const paceNote =
    m.paceScore >= 90
      ? de
        ? `${m.wpm} Wörter pro Minute — ein Tempo, dem man mühelos folgt.`
        : `${m.wpm} words per minute — a pace an audience follows without effort.`
      : m.wpm < 110
        ? de
          ? `${m.wpm} WpM ist gemächlich. Etwas mehr Zug nach vorn hält die Aufmerksamkeit.`
          : `${m.wpm} wpm runs slow. A touch more forward drive will hold attention.`
        : de
          ? `${m.wpm} WpM ist flott. Setze bewusste Pausen, damit Pointen landen können.`
          : `${m.wpm} wpm is quick. Plant deliberate pauses so your points can land.`;

  const topFiller = Object.entries(m.fillers.counts).sort((a, b) => b[1] - a[1])[0];
  const fillerNote =
    m.fillers.total === 0
      ? de
        ? "Keine Füllwörter erkannt — bemerkenswert sauber."
        : "No filler words detected — remarkably clean."
      : de
        ? `${m.fillers.total} Füllwörter (${m.fillers.perMin}/Min.), am häufigsten „${topFiller?.[0]}“. Ersetze sie durch stille Pausen.`
        : `${m.fillers.total} fillers (${m.fillers.perMin}/min), most often “${topFiller?.[0]}”. Replace them with silent pauses.`;

  const fluencyNote =
    m.repetitions.count === 0
      ? de
        ? "Keine Stotterer oder Wortwiederholungen — der Redefluss stand."
        : "No stutters or repeated words — your flow held."
      : de
        ? `${m.repetitions.count} ${m.repetitions.count === 1 ? "Wiederholung" : "Wiederholungen"} (z. B. „${m.repetitions.examples[0] ?? ""}“). Kurz stoppen, atmen, neu ansetzen.`
        : `${m.repetitions.count} ${m.repetitions.count === 1 ? "repetition" : "repetitions"} (e.g. “${m.repetitions.examples[0] ?? ""}”). Stop, breathe, restart the sentence cleanly.`;

  const tips: AiFeedback["tips"] = [];
  if (m.fillerScore < 85)
    tips.push(
      de
        ? { title: "Pausen statt Füllwörter", detail: "Nimm morgen denselben Prompt auf und ersetze jedes „äh“ bewusst durch eine stille Sekunde. Stille wirkt souverän — Füllwörter nicht." }
        : { title: "Trade fillers for silence", detail: "Re-record tomorrow's prompt and consciously replace every “um” with one silent beat. Silence reads as command; fillers don't." },
    );
  if (m.paceScore < 85)
    tips.push(
      de
        ? { title: "Tempo kalibrieren", detail: "Sprich 60 Sekunden auf einen Metronom-Schlag von 2 Wörtern pro Sekunde. So eichst du dein Gefühl für 120–140 WpM." }
        : { title: "Calibrate your pace", detail: "Speak for 60 seconds at roughly two words per beat with a metronome. That trains your feel for the 120–150 wpm sweet spot." },
    );
  if (m.fluencyScore < 85)
    tips.push(
      de
        ? { title: "Sauber neu ansetzen", detail: "Wenn du dich verhaspelst: Satz abbrechen, eine Sekunde Pause, ganzen Satz neu. Halbe Reparaturen hört jeder." }
        : { title: "Restart cleanly", detail: "When you trip: kill the sentence, take one beat, restart the whole sentence. Everyone hears half-repairs." },
    );
  if (tips.length < 2)
    tips.push(
      de
        ? { title: "Länge ausreizen", detail: "Deine Werte sind stabil — geh morgen eine Stufe höher: gleiche Aufgabe, 30 Sekunden länger, ohne Qualitätsverlust." }
        : { title: "Stretch the length", detail: "Your delivery held up — push a level tomorrow: same task, 30 seconds longer, no drop in control." },
    );

  const strengths: string[] = [];
  const best = Math.max(m.paceScore, m.fillerScore, m.fluencyScore);
  if (best === m.paceScore) strengths.push(de ? "Dein Tempo war die stabilste Größe dieser Session." : "Your pacing was the steadiest part of this session.");
  else if (best === m.fillerScore) strengths.push(de ? "Füllwort-Disziplin war die Stärke dieser Session." : "Filler discipline was the strength of this session.");
  else strengths.push(de ? "Dein Redefluss war die Stärke dieser Session." : "Your fluency was the strength of this session.");

  const empty: AiCategory = { score: 0, note: "", improve: "" };
  return {
    eloquence: empty,
    structure: empty,
    stylistic: empty,
    comprehensiveness: empty,
    logic: empty,
    phrasing: { ...empty, rewrites: [] },
    professionalism: { ...empty, flags: [] },
    paceNote,
    fillerNote,
    fluencyNote,
    summary: de
      ? "Offline-Analyse: Die Messwerte oben sind exakt; für das volle Coaching zu Wortwahl und Ausdruck geh online und hol dir das KI-Feedback nach."
      : "Offline analysis: the numbers above are exact; go online and fetch AI coaching for the full read on wording and expression.",
    strengths,
    tips: tips.slice(0, 3),
    wordOfDay: wordOfDay
      ? { used: wordOfDayUsed(transcript, wordOfDay), comment: "" }
      : undefined,
    source: "offline",
  };
}
