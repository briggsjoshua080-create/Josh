import type { AudioTrace, PauseEvent, SpeechSegment } from "./types";
import { mergeTraces } from "./vocal";
import { PAUSE_THRESHOLD_MS, type RecorderResult } from "./speech";

/**
 * A recording runs across one or more legs. A leg ends when the user pauses
 * or when a too-short take picks the mic back up; the next leg starts when
 * they resume. Merging them back into one recording is the only place the
 * app does timestamp arithmetic, so it lives here rather than in the screen.
 */
export interface Leg {
  segments: SpeechSegment[];
  pauses: PauseEvent[];
  durationSec: number;
  /** Wall-clock time the user spent paused after this leg (0 on the last one). */
  pausedAfterMs: number;
  /** When words were heard within this leg (ms from its start); absent or null if none. */
  speech?: RecorderResult["speech"];
  /** Microphone trace for the vocal measurements; in memory only, never in a draft. */
  audio?: AudioTrace;
}

export interface MergedRecording {
  segments: SpeechSegment[];
  pauses: PauseEvent[];
  durationSec: number;
  /**
   * Seconds from the first word heard to the last, across all legs (pauses in
   * between included — they count as silence, like on-mic silence does).
   * Null when no leg knows when speech happened.
   */
  speakingSec: number | null;
  /** All legs' audio on one timeline; absent if no leg had any. */
  audio?: AudioTrace;
  /**
   * Silences between legs (the user tapped Pause). The microphone was off for
   * them, so the audio trace cannot see them; they are counted as pauses
   * exactly as in `pauses`.
   */
  pausedGaps: PauseEvent[];
}

/**
 * Time spent paused counts exactly as silence on-mic does: it advances the
 * clock and, past the same threshold, registers as a pause. Otherwise tapping
 * Pause to think would buy a better pace and a longer clean-speech stretch
 * than thinking out loud does, and the scores would stop meaning anything.
 */
export function mergeLegs(legs: Leg[]): MergedRecording {
  const segments: SpeechSegment[] = [];
  const pauses: PauseEvent[] = [];
  let offsetMs = 0;
  let durationSec = 0;
  let speechStartMs: number | null = null;
  let speechEndMs: number | null = null;
  const audioParts: { trace: AudioTrace; offsetMs: number }[] = [];
  const pausedGaps: PauseEvent[] = [];

  for (const leg of legs) {
    for (const s of leg.segments) segments.push({ ...s, t: s.t + offsetMs });
    for (const p of leg.pauses) pauses.push({ ...p, atMs: p.atMs + offsetMs });

    const legMs = leg.durationSec * 1000;
    if (leg.speech) {
      if (speechStartMs === null) speechStartMs = offsetMs + leg.speech.startMs;
      speechEndMs = offsetMs + leg.speech.endMs;
    }
    if (leg.audio) audioParts.push({ trace: leg.audio, offsetMs });
    if (leg.pausedAfterMs >= PAUSE_THRESHOLD_MS) {
      const gap = { atMs: Math.round(offsetMs + legMs), durationMs: Math.round(leg.pausedAfterMs) };
      pauses.push(gap);
      pausedGaps.push(gap);
    }

    offsetMs += legMs + leg.pausedAfterMs;
    durationSec += leg.durationSec + leg.pausedAfterMs / 1000;
  }

  const speakingSec =
    speechStartMs !== null && speechEndMs !== null ? Math.max(0, (speechEndMs - speechStartMs) / 1000) : null;

  return {
    segments,
    pauses,
    durationSec,
    speakingSec,
    pausedGaps,
    ...(audioParts.length > 0 ? { audio: mergeTraces(audioParts) } : {}),
  };
}
