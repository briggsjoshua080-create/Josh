import type { Lang } from "./types";
import type { Leg } from "./legs";

/**
 * The take in progress, kept on disk while it is recorded.
 *
 * A recording used to live only in memory until Finish. A dead battery, iOS
 * reclaiming the backgrounded app, or one edge swipe back destroyed the whole
 * speech without a word. The draft is what survives those.
 *
 * localStorage rather than IndexedDB on purpose: the draft must be written
 * from `pagehide` / `visibilitychange`, and iOS may suspend the page the moment
 * those handlers return. A localStorage write is synchronous, so it has landed
 * by then; an IndexedDB transaction may not have. A transcript is a few KB.
 *
 * The "fakundiae." prefix means resetAllData() clears it with everything else.
 */
const KEY = "fakundiae.takeDraft.v1";

/** Older than this, a draft is offered for analysis only, not resumed. */
export const DRAFT_RESUME_MAX_MS = 6 * 60 * 60 * 1000;

export interface TakeDraft {
  v: 1;
  kind: "daily" | "scenario";
  refId: string;
  day?: number;
  lang: Lang;
  promptTitle: string;
  promptText: string;
  wordOfDay?: string;
  /** Finished legs plus a snapshot of the live one. */
  legs: Leg[];
  usedTyping: boolean;
  /** When the draft was last written: the moment the take was last known alive. */
  savedAt: number;
}

export type DraftInput = Omit<TakeDraft, "v" | "savedAt">;

const listeners = new Set<() => void>();
function notify() {
  listeners.forEach((fn) => fn());
}
/** For the banner: re-read when a draft is written or cleared in this tab. */
export function subscribeDraft(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function saveDraft(d: DraftInput, now = Date.now()): void {
  try {
    // The microphone trace is large and only useful for the take's own
    // scoring; a recovered draft is analysed without the vocal measurements.
    const legs = d.legs.map(({ audio: _audio, ...leg }) => leg);
    localStorage.setItem(KEY, JSON.stringify({ ...d, legs, v: 1, savedAt: now }));
  } catch {
    // Storage full or blocked: the take is still in memory, nothing else to do.
  }
  notify();
}

export function loadDraft(): TakeDraft | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as TakeDraft;
    if (!d || d.v !== 1 || !Array.isArray(d.legs) || typeof d.refId !== "string") return null;
    return draftWordCount(d) > 0 ? d : null;
  } catch {
    return null;
  }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* storage blocked: nothing was persisted */
  }
  notify();
}

export function draftTranscript(d: Pick<TakeDraft, "legs">): string {
  return d.legs
    .flatMap((l) => l.segments.map((s) => s.text))
    .join(" ")
    .trim();
}

export function draftWordCount(d: Pick<TakeDraft, "legs">): number {
  return draftTranscript(d).split(/\s+/).filter(Boolean).length;
}

/** Whether a draft is recent enough to pick back up where it stopped. */
export function draftResumable(d: TakeDraft, now = Date.now()): boolean {
  return now - d.savedAt <= DRAFT_RESUME_MAX_MS;
}

/**
 * The app shell's "discard and leave" confirm must not be turned back into a
 * draft by the recorder's save-on-unmount. A one-shot flag the recorder reads
 * as it unmounts.
 */
let discardOnUnmount = false;
export function markDiscardOnUnmount(): void {
  discardOnUnmount = true;
}
export function takeDiscardOnUnmount(): boolean {
  const v = discardOnUnmount;
  discardOnUnmount = false;
  return v;
}
