import type { Lang } from "./types";
import { blendScores } from "./types";
import { mergeLegs, type Leg } from "./legs";
import { computeMetrics } from "./metrics";
import { computeEight } from "./progression";
import { wordOfDayUsed } from "./feedback";
import { saveSession, sessionDateISO } from "./db";

/** Everything needed to turn a recording into a stored session. */
export interface TakeInput {
  kind: "daily" | "scenario";
  refId: string;
  day?: number;
  lang: Lang;
  promptTitle: string;
  promptText: string;
  wordOfDay?: string;
  legs: Leg[];
  usedTyping: boolean;
}

/**
 * Store a finished take and return its id. Shared by the recorder's Finish and
 * the "unfinished take" banner, so a take saved from a draft is stored exactly
 * as one saved live.
 *
 * `endedAt` is when the take ended in wall-clock time. Live, that is now; for a
 * draft recovered later it is when the draft was last written. Both the date
 * and the timestamp derive from it minus the duration, i.e. from when the
 * recording STARTED, so a take is credited to the day it was spoken, not the
 * day it was recovered or saved.
 */
export async function saveTake(t: TakeInput, endedAt = Date.now()): Promise<number> {
  const merged = mergeLegs(t.legs);
  const transcript = merged.segments.map((s) => s.text).join(" ");
  const metrics = computeMetrics({
    segments: merged.segments,
    pauses: merged.pauses,
    durationSec: merged.durationSec,
    lang: t.lang,
    speakingSec: merged.speakingSec,
    typed: t.usedTyping,
    // A typed answer has no voice to measure.
    audio: t.usedTyping ? undefined : merged.audio,
    pausedGaps: merged.pausedGaps,
  });

  const startedAt = endedAt - Math.round(merged.durationSec * 1000);

  return saveSession({
    kind: t.kind,
    refId: t.refId,
    day: t.kind === "daily" ? t.day : undefined,
    lang: t.lang,
    dateISO: sessionDateISO(startedAt),
    startedAt,
    tzOffset: new Date(startedAt).getTimezoneOffset(),
    durationSec: Math.round(merged.durationSec),
    transcript,
    segments: merged.segments,
    metrics,
    ai: null,
    scores: blendScores(metrics, null),
    report: null,
    // XP stays pending until the full AI analysis lands (no partial awards).
    progress: {
      scores: computeEight(metrics, null),
      overallScore: null,
      xpEarned: 0,
      wordOfDayUsed: t.wordOfDay ? wordOfDayUsed(transcript, t.wordOfDay) : false,
      wpm: metrics.wpm,
      xpPending: true,
    },
    promptTitle: t.promptTitle,
    promptText: t.promptText,
    wordOfDay: t.wordOfDay,
  });
}
