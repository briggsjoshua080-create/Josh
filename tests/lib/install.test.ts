import { describe, it, expect, beforeEach } from "vitest";
import { NUDGE_SNOOZE_MS, nudgeSnoozed, shouldNudgeInstall, snoozeNudge } from "@/lib/install";

/**
 * In a Safari tab the browser may delete all site data after a week away, and
 * the app holds the only copy of the user's history.
 */
const base = { standalone: false, persisted: false as boolean | null, sessionCount: 3, snoozed: false };

beforeEach(() => localStorage.clear());

describe("shouldNudgeInstall", () => {
  it("nudges a browser-tab user with unprotected history", () => {
    expect(shouldNudgeInstall(base)).toBe(true);
    expect(shouldNudgeInstall({ ...base, persisted: null })).toBe(true);
  });
  it("stays quiet when installed, persisted, empty or snoozed", () => {
    expect(shouldNudgeInstall({ ...base, standalone: true })).toBe(false);
    expect(shouldNudgeInstall({ ...base, persisted: true })).toBe(false);
    expect(shouldNudgeInstall({ ...base, sessionCount: 0 })).toBe(false);
    expect(shouldNudgeInstall({ ...base, snoozed: true })).toBe(false);
  });
});

describe("snooze", () => {
  it("lasts two weeks, then the nudge returns", () => {
    expect(nudgeSnoozed(1_000)).toBe(false);
    snoozeNudge(1_000);
    expect(nudgeSnoozed(1_000 + NUDGE_SNOOZE_MS - 1)).toBe(true);
    expect(nudgeSnoozed(1_000 + NUDGE_SNOOZE_MS)).toBe(false);
  });
});
