import { describe, it, expect, vi, afterEach } from "vitest";
import Dexie from "dexie";

/**
 * Another tab opening a newer schema used to leave this page with a database
 * it could never reopen: every save failed until a manual reload, which
 * destroyed the take. Now the page reloads at once (the take survives it as a
 * draft).
 */
afterEach(async () => {
  vi.unstubAllGlobals();
  await Dexie.delete("orato");
});

describe("versionchange", () => {
  it("closes this connection and reloads onto the current code", async () => {
    const reload = vi.fn();
    vi.stubGlobal("window", { location: { reload } });
    vi.resetModules();
    const { db } = await import("@/lib/db");
    await db.open();

    // A newer build in another tab opens the same database at a higher version.
    const newer = new Dexie("orato");
    newer.version(db.verno + 1).stores({ sessions: "++id, dateISO, kind, startedAt, day" });
    await newer.open();

    expect(db.isOpen()).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
    newer.close();
  });
});
