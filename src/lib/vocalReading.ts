import type { VocalMetrics } from "./types";
import { PITCH_SD_BAND, PAUSE_MEDIAN_BAND_MS, PAUSE_RATE_BAND, VOLUME_SD_BAND } from "./vocal";

/** Which plain-language reading to show under each vocal number. */
export type PitchReading = "flat" | "calm" | "lively" | "wild";
export type PauseReading = "none" | "short" | "long" | "someLong" | "good";
export type RunReading = "choppy" | "steady" | "long";
export type VolumeReading = "flat" | "good" | "wide";
export type PauseRateReading = "few" | "good" | "many";
export type PlacementReading = "off" | "mixed" | "good";

/** Longest unbroken stretch: below this it sounds chopped up, above it the listener gets no breather. */
export const RUN_CHOPPY_SEC = 8;
export const RUN_LONG_SEC = 25;
/** Below this the voice is close to a monotone. */
const PITCH_FLAT_SD = 1.5;

export function pitchReading(pitchSdSt: number): PitchReading {
  if (pitchSdSt < PITCH_FLAT_SD) return "flat";
  if (pitchSdSt < PITCH_SD_BAND[0]) return "calm";
  if (pitchSdSt <= PITCH_SD_BAND[1]) return "lively";
  return "wild";
}

export function pauseReading(p: VocalMetrics["pauses"]): PauseReading {
  if (p.count === 0 || p.medianMs === null) return "none";
  if (p.medianMs < PAUSE_MEDIAN_BAND_MS[0]) return "short";
  if (p.medianMs > PAUSE_MEDIAN_BAND_MS[1]) return "long";
  if (p.over2s > 0) return "someLong";
  return "good";
}

export function runReading(cleanSec: number): RunReading {
  if (cleanSec < RUN_CHOPPY_SEC) return "choppy";
  if (cleanSec > RUN_LONG_SEC) return "long";
  return "steady";
}

/** Loudness spread (dB). Phones narrow it with automatic gain control, so only the extremes are called out. */
export function volumeReading(volumeSdDb: number): VolumeReading {
  if (volumeSdDb < VOLUME_SD_BAND[0]) return "flat";
  if (volumeSdDb > VOLUME_SD_BAND[1]) return "wide";
  return "good";
}

/** Pauses per minute of speaking. */
export function pauseRateReading(perMin: number): PauseRateReading {
  if (perMin < PAUSE_RATE_BAND[0]) return "few";
  if (perMin > PAUSE_RATE_BAND[1]) return "many";
  return "good";
}

/** Share of pauses that fall where a sentence ends. */
export function placementReading(share: number): PlacementReading {
  if (share < 0.4) return "off";
  if (share < 0.7) return "mixed";
  return "good";
}
