import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import Dexie from "dexie";
import type { Leg } from "@/lib/legs";
import {
  DRAFT_RESUME_MAX_MS,
  clearDraft,
  draftResumable,
  draftWordCount,
  loadDraft,
  markDiscardOnUnmount,
  saveDraft,
  subscribeDraft,
  takeDiscardOnUnmount,
  type DraftInput,
} from "@/lib/draft";

/**
 * The draft is the only copy of a take until Finish: a dead battery, iOS
 * reclaiming the app, or a swipe back used to destroy the whole speech.
 */

const leg = (text: string, durationSec = 10): Leg => ({
  segments: [{ text, t: 0 }],
  pauses: [],
  durationSec,
  pausedAfterMs: 0,
  speech: { startMs: 0, endMs: durationSec * 1000 },
});

const input = (over: Partial<DraftInput> = {}): DraftInput => ({
  kind: "scenario",
  refId: "imp-001",
  lang: "en",
  promptTitle: "A title",
  promptText: "A prompt",
  legs: [leg("one two three four five six"), leg("seven eight nine ten eleven")],
  usedTyping: false,
  ...over,
});

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("take drafts", () => {
  it("round-trips everything needed to rebuild the take", () => {
    saveDraft(input(), 1_000);
    const d = loadDraft()!;
    expect(d.legs).toHaveLength(2);
    expect(d.refId).toBe("imp-001");
    expect(d.savedAt).toBe(1_000);
    expect(draftWordCount(d)).toBe(11);
  });

  it("ignores a draft with no words in it", () => {
    saveDraft(input({ legs: [leg("   ")] }));
    expect(loadDraft()).toBeNull();
  });

  it("survives garbage in storage", () => {
    localStorage.setItem("fakundiae.takeDraft.v1", "{not json");
    expect(loadDraft()).toBeNull();
  });

  it("swallows a full disk instead of breaking the recording", () => {
    // A replacement object rather than a spy: the suite's localStorage stub
    // is a Proxy, which a spy cannot cleanly restore.
    vi.stubGlobal("localStorage", {
      setItem: () => {
        throw new DOMException("full", "QuotaExceededError");
      },
    });
    expect(() => saveDraft(input())).not.toThrow();
    vi.unstubAllGlobals();
  });

  it("clears, and tells subscribers about every change", () => {
    const seen = vi.fn();
    const off = subscribeDraft(seen);
    saveDraft(input());
    clearDraft();
    off();
    saveDraft(input());
    expect(seen).toHaveBeenCalledTimes(2);
    clearDraft();
    expect(loadDraft()).toBeNull();
  });

  it("offers resume only while the draft is recent", () => {
    saveDraft(input(), 0);
    const d = loadDraft()!;
    expect(draftResumable(d, DRAFT_RESUME_MAX_MS)).toBe(true);
    expect(draftResumable(d, DRAFT_RESUME_MAX_MS + 1)).toBe(false);
  });

  it("is wiped by Reset all data", async () => {
    saveDraft(input());
    vi.resetModules();
    const { resetAllData, db } = await import("@/lib/db");
    await resetAllData();
    expect(localStorage.getItem("fakundiae.takeDraft.v1")).toBeNull();
    db.close();
    await Dexie.delete("orato");
  });

  it("the discard-on-unmount flag is one-shot", () => {
    expect(takeDiscardOnUnmount()).toBe(false);
    markDiscardOnUnmount();
    expect(takeDiscardOnUnmount()).toBe(true);
    expect(takeDiscardOnUnmount()).toBe(false);
  });
});

describe("saveTake from a recovered draft", () => {
  afterEach(async () => {
    await Dexie.delete("orato");
  });

  it("credits the take to when it was spoken, not when it was recovered", async () => {
    vi.resetModules();
    const { saveTake } = await import("@/lib/take");
    const { db, getSession } = await import("@/lib/db");
    // Spoken at 23:00 on 1 Dec, recovered two days later.
    const endedAt = new Date(2026, 11, 1, 23, 0, 20).getTime();
    const id = await saveTake({ ...input(), kind: "daily", day: 3 }, endedAt);
    const s = (await getSession(id))!;
    expect(s.dateISO).toBe("2026-12-01");
    expect(s.startedAt).toBe(endedAt - 20_000);
    expect(s.transcript).toBe("one two three four five six seven eight nine ten eleven");
    expect(s.day).toBe(3);
    expect(s.report).toBeNull();
    expect(s.progress?.xpPending).toBe(true);
    db.close();
  });
});
