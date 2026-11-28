import { describe, it, expect, vi, afterEach } from "vitest";
import { computeMetrics } from "@/lib/metrics";
import { mergeLegs, type Leg } from "@/lib/legs";
import { SYSTEM_PROMPT } from "../../server/coach";
import type { SpeechSegment } from "@/lib/types";

/** `n` words of plain, filler-free text. */
const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(" ");
const seg = (text: string, t = 0): SpeechSegment => ({ text, t });

describe("speed is measured from the first word to the last", () => {
  it("does not charge silence before the first word to the speaker's pace", () => {
    // 140 words spoken in 60 s, after 12 s of reading the prompt in silence.
    const m = computeMetrics({ segments: [seg(words(140))], pauses: [], durationSec: 72, speakingSec: 60, lang: "en" });
    expect(m.wpm).toBe(140);
    expect(m.paceScore).toBe(100);
    expect(m.speakingSec).toBe(60);
  });

  it("measured over the whole recording the same take reads ~117 wpm", () => {
    // The old behaviour, kept as the fallback when no speech window is known.
    const m = computeMetrics({ segments: [seg(words(140))], pauses: [], durationSec: 72, lang: "en" });
    expect(m.wpm).toBe(117);
  });

  it("uses the same window for filler and hedge rates", () => {
    const text = `${words(100)} um um um um um um`;
    const whole = computeMetrics({ segments: [seg(text)], pauses: [], durationSec: 120, lang: "en" });
    const windowed = computeMetrics({ segments: [seg(text)], pauses: [], durationSec: 120, speakingSec: 60, lang: "en" });
    expect(whole.fillers.perMin).toBe(3);
    expect(windowed.fillers.perMin).toBe(6);
  });

  it("falls back to the whole recording when the window is unknown, tiny or impossible", () => {
    const base = { segments: [seg(words(100))], pauses: [], durationSec: 60, lang: "en" as const };
    expect(computeMetrics({ ...base, speakingSec: null }).wpm).toBe(100);
    // A burst of typed text has a ~0 s window; 100 words in 1 s would read 6000 wpm.
    expect(computeMetrics({ ...base, speakingSec: 1 }).wpm).toBe(100);
    // A window longer than the recording is a clock error, not data.
    expect(computeMetrics({ ...base, speakingSec: 90 }).wpm).toBe(100);
    expect(computeMetrics({ ...base, speakingSec: 1 }).speakingSec).toBeUndefined();
  });

  it("tells the coach what the speed is measured over, in both languages", () => {
    expect(SYSTEM_PROMPT.en).toContain("speakingSec");
    expect(SYSTEM_PROMPT.de).toContain("speakingSec");
  });
});

const leg = (over: Partial<Leg> = {}): Leg => ({
  segments: [],
  pauses: [],
  durationSec: 0,
  pausedAfterMs: 0,
  ...over,
});

describe("mergeLegs speaking window", () => {
  it("passes a single leg's window through", () => {
    const merged = mergeLegs([leg({ durationSec: 72, speech: { startMs: 12_000, endMs: 70_000 } })]);
    expect(merged.speakingSec).toBe(58);
  });

  it("spans from the first leg's first word to the last leg's last word, pause included", () => {
    const merged = mergeLegs([
      leg({ durationSec: 30, pausedAfterMs: 5_000, speech: { startMs: 8_000, endMs: 28_000 } }),
      leg({ durationSec: 20, speech: { startMs: 1_000, endMs: 19_000 } }),
    ]);
    // Starts at 8 s; second leg begins at 35 s, last word at 35 + 19 = 54 s.
    expect(merged.speakingSec).toBe(46);
  });

  it("skips legs with no speech at either end", () => {
    const merged = mergeLegs([
      leg({ durationSec: 10, pausedAfterMs: 2_000, speech: null }),
      leg({ durationSec: 30, pausedAfterMs: 0, speech: { startMs: 4_000, endMs: 25_000 } }),
      leg({ durationSec: 6, speech: null }),
    ]);
    expect(merged.speakingSec).toBe(21);
  });

  it("is null when no leg knows when speech happened", () => {
    expect(mergeLegs([leg({ durationSec: 10 })]).speakingSec).toBeNull();
    expect(mergeLegs([leg({ durationSec: 10, speech: null })]).speakingSec).toBeNull();
  });
});

/** Same fake engine as speech.test.ts, with a clock the test controls. */
class FakeRecognition {
  static last: FakeRecognition | null = null;
  lang = "";
  continuous = false;
  interimResults = false;
  onresult: ((e: unknown) => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  constructor() {
    FakeRecognition.last = this;
  }
  start() {}
  abort() {}
  stop() {}
}

async function sessionAtClock(clock: { now: number }) {
  vi.resetModules();
  vi.spyOn(performance, "now").mockImplementation(() => clock.now);
  vi.stubGlobal("window", { SpeechRecognition: FakeRecognition, setTimeout, clearTimeout, setInterval, clearInterval });
  vi.stubGlobal("navigator", {});
  const { SpeechSession } = await import("@/lib/speech");
  const session = new SpeechSession("en", { onTranscript: () => {}, onLevel: () => {}, onError: () => {} });
  await session.start();
  return session;
}

const result = (text: string, isFinal: boolean) => ({ resultIndex: 0, results: [{ isFinal, 0: { transcript: text } }] });

describe("SpeechSession reports when the speaker actually spoke", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("starts the window at the first heard word, not at the record button", async () => {
    const clock = { now: 1_000 };
    const session = await sessionAtClock(clock);
    clock.now = 1_000 + 12_000; // twelve seconds reading the prompt in silence
    FakeRecognition.last!.onresult!(result("hello", false));
    clock.now = 1_000 + 70_000;
    FakeRecognition.last!.onresult!(result("hello there everyone gathered here today", true));
    clock.now = 1_000 + 75_000; // five more seconds before Finish
    const r = session.stop();
    expect(r.speech).toEqual({ startMs: 12_000, endMs: 70_000 });
    expect(r.durationSec).toBe(75);
  });

  it("never ends the window after the Finish tap", async () => {
    const clock = { now: 0 };
    const session = await sessionAtClock(clock);
    clock.now = 2_000;
    FakeRecognition.last!.onresult!(result("one two three", false));
    clock.now = 10_000; // a late final result lands after endedAt was taken below
    FakeRecognition.last!.onresult!(result("one two three four five", true));
    const r = session.stop(9_000);
    expect(r.speech!.endMs).toBe(9_000);
  });

  it("reports no loudness: the level meter only drives the on-screen glow", async () => {
    const clock = { now: 0 };
    const session = await sessionAtClock(clock);
    clock.now = 1_000;
    expect("volume" in session.stop()).toBe(false);
  });

  it("reports no window when nothing was heard", async () => {
    const clock = { now: 0 };
    const session = await sessionAtClock(clock);
    clock.now = 5_000;
    expect(session.stop().speech).toBeNull();
  });
});
