import { PitchDetector } from "pitchy";
import type { AudioTrace, PauseEvent, SpeechSegment, VocalMetrics } from "./types";

/**
 * Delivery measured from the microphone signal, on the device. The audio
 * itself is never stored or sent: only the numbers in VocalMetrics leave this
 * module. Everything here is a pure function of a trace (one row per ~50 ms
 * frame), so it is tested with synthetic signals.
 */

/* ————— Frame analysis ————— */

/** Samples per analysis frame: ~43 ms at 48 kHz, long enough for a 70 Hz voice. */
export const FRAME_SIZE = 2048;
/** Below this pitch-clarity (0–1) a frame is breath, noise or consonant, not a voiced vowel. */
export const CLARITY_MIN = 0.9;
/** Human speech fundamentals; anything outside is a tracker artefact. */
export const VOICE_HZ: [number, number] = [60, 500];
/** A frame quieter than this is never voiced, whatever the tracker says. */
export const VOICED_MIN_DB = -55;
/** Floor for the dB readout so digital silence is a number, not −Infinity. */
export const DB_FLOOR = -100;
/** Reference pitch for the semitone scale. Only differences are ever used. */
const REF_HZ = 440;

/** Level (dB) and voiced pitch (semitones re 440 Hz, null if unvoiced) of one frame. */
export function frameFeatures(
  buf: Float32Array,
  sampleRate: number,
  detector: PitchDetector<Float32Array>,
): { db: number; st: number | null } {
  let sum = 0;
  for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
  const rms = Math.sqrt(sum / buf.length);
  const db = rms > 0 ? Math.max(DB_FLOOR, 20 * Math.log10(rms)) : DB_FLOOR;
  if (db < VOICED_MIN_DB) return { db, st: null };
  const [hz, clarity] = detector.findPitch(buf, sampleRate);
  if (clarity < CLARITY_MIN || hz < VOICE_HZ[0] || hz > VOICE_HZ[1]) return { db, st: null };
  return { db, st: 12 * Math.log2(hz / REF_HZ) };
}

/** Round a trace value for compact storage; 0.1 dB / 0.1 semitone is far below the measurement noise. */
export const round1 = (n: number) => Math.round(n * 10) / 10;

export function newDetector(): PitchDetector<Float32Array> {
  return PitchDetector.forFloat32Array(FRAME_SIZE);
}

/** Run a whole signal through the same per-frame analysis the live recorder uses. */
export function traceFromSignal(samples: Float32Array, sampleRate: number, hopMs = 50): AudioTrace {
  const detector = newDetector();
  const hop = Math.round((sampleRate * hopMs) / 1000);
  const trace: AudioTrace = { tMs: [], db: [], st: [] };
  for (let at = 0; at + FRAME_SIZE <= samples.length; at += hop) {
    const f = frameFeatures(samples.subarray(at, at + FRAME_SIZE), sampleRate, detector);
    trace.tMs.push(Math.round((at / sampleRate) * 1000));
    trace.db.push(round1(f.db));
    trace.st.push(f.st === null ? null : round1(f.st));
  }
  return trace;
}

/** Join per-leg traces onto one timeline (each leg's frames are relative to its own start). */
export function mergeTraces(parts: { trace: AudioTrace; offsetMs: number }[]): AudioTrace {
  const out: AudioTrace = { tMs: [], db: [], st: [] };
  for (const { trace, offsetMs } of parts) {
    for (let i = 0; i < trace.tMs.length; i++) {
      out.tMs.push(trace.tMs[i] + offsetMs);
      out.db.push(trace.db[i]);
      out.st.push(trace.st[i]);
    }
  }
  return out;
}

/* ————— Silence and pauses ————— */

/**
 * A frame is silent when it sits this far below the speaker's own loud level
 * (90th percentile). Relative, so a quiet voice or a hot microphone gets the
 * same treatment; a noisy room above this line reads as speech and hides
 * pauses, which is the honest limit of any level-based detector.
 */
export const SILENCE_BELOW_LOUD_DB = 25;
/** Never call anything above this silent, however quiet the speaker. */
export const SILENCE_CEILING_DB = -40;
/** Shorter gaps are consonant closures and breaths, not pauses. */
export const MIN_PAUSE_MS = 350;
/** A pause this long or longer reads as dead air rather than emphasis. */
export const LONG_PAUSE_MS = 2000;
/** Between two frames more than this apart the page was throttled; the time is unknown, not silent. */
export const MAX_FRAME_GAP_MS = 400;
/** A segment boundary within this window after a pause's start counts as the pause sitting at a sentence end. */
export const BOUNDARY_WINDOW_MS = 2000;
/** Placement needs real segmentation: Chrome can return one long segment for the whole take. */
export const MIN_SEGMENTS_FOR_PLACEMENT = 4;
/** Less speech than this is too little to read variety or pauses from. */
export const MIN_SPEECH_SEC = 12;
/** Fewer voiced seconds than this cannot support a pitch measurement. */
export const MIN_VOICED_SEC = 4;

export interface Pause {
  atMs: number;
  durationMs: number;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return NaN;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}
const sortAsc = (xs: number[]) => [...xs].sort((a, b) => a - b);

function stdDev(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length);
}

/** The level below which a frame counts as silent, for this trace. */
export function silenceThresholdDb(trace: AudioTrace): number {
  const loud = percentile(sortAsc(trace.db), 0.9);
  return Number.isNaN(loud) ? DB_FLOOR : Math.min(loud - SILENCE_BELOW_LOUD_DB, SILENCE_CEILING_DB);
}

/**
 * Gaps of silence inside the speech: from the first to the last speaking
 * frame, so the lead-in and the tail are not pauses. Also returns how long
 * the speaking window is and how many ms of it were speech.
 */
export function findPauses(trace: AudioTrace): { pauses: Pause[]; windowMs: number; speechMs: number; frameMs: number } {
  const n = trace.tMs.length;
  const threshold = silenceThresholdDb(trace);
  const speaking = trace.db.map((d) => d >= threshold);
  const first = speaking.indexOf(true);
  const last = speaking.lastIndexOf(true);
  if (first < 0) return { pauses: [], windowMs: 0, speechMs: 0, frameMs: 50 };

  const diffs: number[] = [];
  for (let i = 1; i < n; i++) {
    const d = trace.tMs[i] - trace.tMs[i - 1];
    if (d <= MAX_FRAME_GAP_MS) diffs.push(d);
  }
  const frameMs = percentile(sortAsc(diffs), 0.5) || 50;

  const pauses: Pause[] = [];
  let speechMs = 0;
  let runStart = -1;
  const close = (endIdx: number) => {
    if (runStart < 0) return;
    const durationMs = trace.tMs[endIdx] - trace.tMs[runStart] + frameMs;
    if (durationMs >= MIN_PAUSE_MS) pauses.push({ atMs: trace.tMs[runStart], durationMs: Math.round(durationMs) });
    runStart = -1;
  };
  for (let i = first; i <= last; i++) {
    const hole = i > first && trace.tMs[i] - trace.tMs[i - 1] > MAX_FRAME_GAP_MS;
    if (hole) runStart = -1; // unknown time, not silence
    if (speaking[i]) {
      close(i - 1);
      speechMs += frameMs;
    } else if (runStart < 0) {
      runStart = i;
    }
  }
  return { pauses, windowMs: trace.tMs[last] - trace.tMs[first] + frameMs, speechMs, frameMs };
}

/* ————— Pitch and volume variation ————— */

/** A pitch more than this many semitones from the speaker's median is an octave error, not expression. */
export const OCTAVE_OUTLIER_ST = 9;

export function pitchVariation(trace: AudioTrace): { sdSt: number; rangeSt: number; voicedFrames: number } {
  const voiced = trace.st.filter((v): v is number => v !== null);
  if (voiced.length === 0) return { sdSt: 0, rangeSt: 0, voicedFrames: 0 };
  const sorted = sortAsc(voiced);
  const median = percentile(sorted, 0.5);
  const kept = voiced.filter((v) => Math.abs(v - median) <= OCTAVE_OUTLIER_ST);
  const keptSorted = sortAsc(kept);
  return {
    // Relative to the speaker's own centre: a bass and a soprano reading the
    // same lines score the same.
    sdSt: stdDev(kept),
    rangeSt: percentile(keptSorted, 0.9) - percentile(keptSorted, 0.1),
    voicedFrames: voiced.length,
  };
}

/** Spread of the level over the frames that are speech, in dB. */
export function volumeVariation(trace: AudioTrace): number {
  const threshold = silenceThresholdDb(trace);
  return stdDev(trace.db.filter((d) => d >= threshold));
}

/* ————— Scores ————— */

/**
 * Vocal variety bands. Pitch spread (SD in semitones around the speaker's own
 * mean): a flat monotone is well under 1.5, engaged speech 2–5, theatrical
 * above that. Full marks inside the band; below it the score climbs linearly
 * from PITCH_FLAT_SD (floor) to the band's start; above it the score eases off
 * rather than rising, so wild swings never beat the band.
 */
export const PITCH_SD_FLAT = 0.5;
export const PITCH_SD_BAND: [number, number] = [2.5, 5];
export const PITCH_SD_WILD = 8;
/** Score at and beyond PITCH_SD_WILD. */
export const WILD_SCORE = 70;
/** Score at and below PITCH_SD_FLAT / VOLUME_SD_FLAT. */
export const FLAT_SCORE = 10;
/** Loudness spread (SD in dB of speaking frames). Phones' automatic gain control narrows it, so the band is modest. */
export const VOLUME_SD_FLAT = 1;
export const VOLUME_SD_BAND: [number, number] = [3, 7];
export const VOLUME_SD_WILD = 12;
/** Pitch is the stronger cue for monotony; volume is confounded by gain control and mic distance. */
export const PITCH_WEIGHT = 0.7;

function bandScore(x: number, flat: number, band: [number, number], wild: number): number {
  if (x >= band[0] && x <= band[1]) return 100;
  if (x < band[0]) {
    const t = Math.max(0, Math.min(1, (x - flat) / (band[0] - flat)));
    return FLAT_SCORE + (100 - FLAT_SCORE) * t;
  }
  const t = Math.max(0, Math.min(1, (x - band[1]) / (wild - band[1])));
  return 100 - (100 - WILD_SCORE) * t;
}

export function vocalVarietyScore(pitchSdSt: number, volumeSdDb: number): number {
  const pitch = bandScore(pitchSdSt, PITCH_SD_FLAT, PITCH_SD_BAND, PITCH_SD_WILD);
  const volume = bandScore(volumeSdDb, VOLUME_SD_FLAT, VOLUME_SD_BAND, VOLUME_SD_WILD);
  return Math.round(PITCH_WEIGHT * pitch + (1 - PITCH_WEIGHT) * volume);
}

/**
 * Pause quality. Pauses are good when there are some, they are short enough to
 * be emphasis, and they sit where a sentence ends.
 */
export const PAUSE_RATE_BAND: [number, number] = [3, 16]; // per minute of speaking
export const PAUSE_RATE_PENALTY = 10; // points per pause/min outside the band
export const PAUSE_MEDIAN_BAND_MS: [number, number] = [500, 1400];
export const PAUSE_MEDIAN_PENALTY_PER_100MS = 6;
export const PAUSE_LONG_SHARE_PENALTY = 120; // points per 100% of pauses over LONG_PAUSE_MS
export const PAUSE_SCORE_FLOOR = 25;
/** Placement is worth less: it can only be read when the recogniser segments finely. */
export const PAUSE_WEIGHTS = { rate: 0.4, length: 0.4, placement: 0.2 } as const;
/** Score when there were no pauses to judge the length of. */
export const NO_PAUSES_LENGTH_SCORE = 70;

const clamp100 = (v: number) => Math.max(0, Math.min(100, v));

export function pauseQualityScore(p: {
  perMin: number;
  medianMs: number | null;
  longShare: number;
  atBoundaryShare: number | null;
}): number {
  const [rLo, rHi] = PAUSE_RATE_BAND;
  const rateDist = p.perMin < rLo ? rLo - p.perMin : p.perMin > rHi ? p.perMin - rHi : 0;
  const rate = clamp100(100 - rateDist * PAUSE_RATE_PENALTY);

  let length: number;
  if (p.medianMs === null) {
    length = NO_PAUSES_LENGTH_SCORE;
  } else {
    const [mLo, mHi] = PAUSE_MEDIAN_BAND_MS;
    const dist = p.medianMs < mLo ? mLo - p.medianMs : p.medianMs > mHi ? p.medianMs - mHi : 0;
    const median = clamp100(100 - (dist / 100) * PAUSE_MEDIAN_PENALTY_PER_100MS);
    const longs = clamp100(100 - p.longShare * PAUSE_LONG_SHARE_PENALTY);
    length = (median + longs) / 2;
  }

  let score: number;
  if (p.atBoundaryShare === null) {
    const w = PAUSE_WEIGHTS.rate + PAUSE_WEIGHTS.length;
    score = (PAUSE_WEIGHTS.rate * rate + PAUSE_WEIGHTS.length * length) / w;
  } else {
    const placement = 40 + 60 * p.atBoundaryShare;
    score = PAUSE_WEIGHTS.rate * rate + PAUSE_WEIGHTS.length * length + PAUSE_WEIGHTS.placement * placement;
  }
  return Math.round(Math.max(PAUSE_SCORE_FLOOR, Math.min(100, score)));
}

/**
 * Whether each pause sits at a segment boundary (a sentence-ending stop,
 * judged from when the recogniser finalised a segment). Null when there are
 * too few segments to say.
 */
export function atBoundaryShare(pauses: Pause[], segments: SpeechSegment[]): number | null {
  if (segments.length < MIN_SEGMENTS_FOR_PLACEMENT || pauses.length === 0) return null;
  const at = pauses.filter((p) => segments.some((s) => s.t >= p.atMs && s.t <= p.atMs + p.durationMs + BOUNDARY_WINDOW_MS));
  return at.length / pauses.length;
}

/**
 * Everything the app measures from the audio. Null when there is too little
 * speech to measure honestly: the caller then leaves vocal variety out of the
 * average, like Pace for a typed answer.
 *
 * `extraPauses` are silences the trace cannot see because the mic was off
 * (the user tapped Pause between legs); they count like on-mic silence.
 */
export function analyzeVocal(
  trace: AudioTrace,
  segments: SpeechSegment[] = [],
  extraPauses: PauseEvent[] = [],
): VocalMetrics | null {
  if (trace.tMs.length === 0) return null;
  const found = findPauses(trace);
  if (found.speechMs / 1000 < MIN_SPEECH_SEC) return null;
  const pitch = pitchVariation(trace);
  const voicedSec = (pitch.voicedFrames * found.frameMs) / 1000;
  if (voicedSec < MIN_VOICED_SEC) return null;

  const pauses = [...found.pauses, ...extraPauses.map((p) => ({ atMs: p.atMs, durationMs: p.durationMs }))].sort(
    (a, b) => a.atMs - b.atMs,
  );
  const windowMin = Math.max(found.windowMs / 60_000, 1 / 60);
  const lengths = sortAsc(pauses.map((p) => p.durationMs));
  const medianMs = lengths.length > 0 ? Math.round(percentile(lengths, 0.5)) : null;
  const over2s = pauses.filter((p) => p.durationMs >= LONG_PAUSE_MS).length;
  const boundary = atBoundaryShare(pauses, segments);
  const perMin = +(pauses.length / windowMin).toFixed(1);
  const volumeSdDb = volumeVariation(trace);

  return {
    pitchSdSt: +pitch.sdSt.toFixed(2),
    pitchRangeSt: +pitch.rangeSt.toFixed(1),
    volumeSdDb: +volumeSdDb.toFixed(1),
    voicedSec: Math.round(voicedSec),
    pauses: {
      count: pauses.length,
      perMin,
      medianMs,
      over2s,
      atBoundaryShare: boundary === null ? null : +boundary.toFixed(2),
    },
    varietyScore: vocalVarietyScore(pitch.sdSt, volumeSdDb),
    pauseScore: pauseQualityScore({
      perMin,
      medianMs,
      longShare: pauses.length > 0 ? over2s / pauses.length : 0,
      atBoundaryShare: boundary,
    }),
  };
}
