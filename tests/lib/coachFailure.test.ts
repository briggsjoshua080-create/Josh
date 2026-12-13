import { afterEach, describe, expect, it, vi } from "vitest";
import { coachFailureCode, coachFailureKey, CoachUnavailableError, requestReport } from "@/lib/feedback";
import { strings as baseStrings } from "@/lib/strings";
import { appStrings } from "@/lib/strings-app";
import type { Metrics } from "@/lib/types";

const strings = { ...baseStrings, ...appStrings };

const metrics = {
  durationSec: 11,
  wordCount: 25,
  wpm: 120,
  fillers: { total: 0, perMin: 0, counts: {} },
  repetitions: { count: 0, examples: [] },
  pauses: { count: 0, longestMs: 0 },
  vocab: { unique: 20, ttr: 0.8, avgWordLen: 4 },
  paceScore: 80,
  fillerScore: 90,
  fluencyScore: 80,
} as Metrics;

const req = { lang: "de" as const, promptTitle: "t", promptText: "p", transcript: "some words here", durationSec: 11, metrics };

afterEach(() => vi.unstubAllGlobals());

describe("coachFailureKey", () => {
  it("names a missing server key from the server's own word", () => {
    expect(coachFailureKey("503", "no_key")).toBe("coachWhyNoKey");
  });
  it("tells an upstream AI error apart from a dropped connection", () => {
    expect(coachFailureKey("502", "upstream")).toBe("coachWhyUpstream");
    expect(coachFailureKey("network")).toBe("coachWhyNetwork");
  });
  it("treats unreadable replies, rejections and blocks as their own causes", () => {
    expect(coachFailureKey("502", "truncated")).toBe("coachWhyReply");
    expect(coachFailureKey("bad_shape")).toBe("coachWhyReply");
    expect(coachFailureKey("400", "bad_request")).toBe("coachWhyRejected");
    expect(coachFailureKey("413")).toBe("coachWhyRejected");
    expect(coachFailureKey("403")).toBe("coachWhyBlocked");
    expect(coachFailureKey("404")).toBe("coachWhyMissing");
  });
  it("falls back to a server error for anything unknown", () => {
    expect(coachFailureKey("500")).toBe("coachWhyServer");
    expect(coachFailureKey("599", "odd")).toBe("coachWhyServer");
  });
  it("only returns keys that exist in both languages", () => {
    for (const r of ["network", "403", "400", "404", "500", "bad_json"]) {
      const s = strings[coachFailureKey(r)];
      expect(s.en.length).toBeGreaterThan(0);
      expect(s.de.length).toBeGreaterThan(0);
    }
  });
});

describe("coachFailureCode", () => {
  it("shows status and server word together", () => {
    expect(coachFailureCode("503", "no_key")).toBe("503 · no_key");
    expect(coachFailureCode("network")).toBe("network");
  });
});

describe("requestReport failures", () => {
  it("carries the server's error word", async () => {
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ error: "no_key" }), { status: 503 }));
    const err = await requestReport(req).catch((e) => e);
    expect(err).toBeInstanceOf(CoachUnavailableError);
    expect(err.message).toBe("503");
    expect(err.detail).toBe("no_key");
  });
  it("still reports the status when the body is not JSON", async () => {
    vi.stubGlobal("fetch", async () => new Response("<html>Bad gateway</html>", { status: 502 }));
    const err = await requestReport(req).catch((e) => e);
    expect(err.message).toBe("502");
    expect(err.detail).toBeUndefined();
  });
});

describe("a slow coach is a timeout, not a lost connection", () => {
  it("classifies a timeout abort as timeout", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new DOMException("signal timed out", "TimeoutError");
    });
    const err = await requestReport(req).catch((e) => e);
    expect(err.message).toBe("timeout");
  });
  it("classifies a plain abort as timeout too (some iOS versions report AbortError)", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new DOMException("aborted", "AbortError");
    });
    const err = await requestReport(req).catch((e) => e);
    expect(err.message).toBe("timeout");
  });
  it("still calls a real fetch failure a network error", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("Load failed");
    });
    const err = await requestReport(req).catch((e) => e);
    expect(err.message).toBe("network");
  });
  it("has its own plain-language reason in both languages", () => {
    expect(coachFailureKey("timeout")).toBe("coachWhyTimeout");
    expect(strings.coachWhyTimeout.en.length).toBeGreaterThan(0);
    expect(strings.coachWhyTimeout.de.length).toBeGreaterThan(0);
  });
  it("treats the server's own 504 as a timeout reason too", () => {
    expect(coachFailureKey("504")).toBe("coachWhyTimeout");
  });
});

describe("requestReportOnce", () => {
  it("never pays for two analyses of the same take at once", async () => {
    const { requestReportOnce } = await import("@/lib/feedback");
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const fetchMock = vi.fn(async () => {
      await gate;
      return new Response(JSON.stringify({ error: "overloaded" }), { status: 503 });
    });
    vi.stubGlobal("fetch", fetchMock);

    // Leave the Feedback screen mid-analysis and come back: a second call.
    const a = requestReportOnce(7, req).catch((e) => e);
    const b = requestReportOnce(7, req).catch((e) => e);
    release();
    const [ea, eb] = await Promise.all([a, b]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(ea).toBe(eb);

    // Once settled, a deliberate retry is a new request.
    await requestReportOnce(7, req).catch(() => {});
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("a reply missing a required field is a failure", () => {
  const judged = ["fluency", "confidence", "clarity", "message", "structure", "conciseness", "wordPower", "engagement", "audienceFocus"];
  const full = () => ({
    scores: Object.fromEntries(judged.map((k) => [k, 70])),
    oneLiners: Object.fromEntries([...judged, "pace", "vocalVariety"].map((k) => [k, "ok"])),
    drill: "Record it again.",
    scoreVersion: 2,
    tighten: { quote: "q", rewrite: "r" },
    hardToCatch: [],
    articulation: 70,
  });
  const reply = (body: unknown) => {
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify(body), { status: 200 }));
    return requestReport({ lang: "en", promptTitle: "t", promptText: "p", transcript: "some words", durationSec: 60, metrics: {} as never });
  };
  afterEach(() => vi.unstubAllGlobals());

  it("accepts a complete reply", async () => {
    await expect(reply(full())).resolves.toBeTruthy();
  });

  it("rejects a reply with no score for one of the new metrics", async () => {
    const r = full();
    delete (r.scores as Record<string, number>).audienceFocus;
    await expect(reply(r)).rejects.toMatchObject({ message: "bad_shape" });
  });

  it("rejects a reply with no drill or a missing one-liner", async () => {
    const noDrill = full() as Record<string, unknown>;
    delete noDrill.drill;
    await expect(reply(noDrill)).rejects.toMatchObject({ message: "bad_shape" });
    const noLine = full();
    delete (noLine.oneLiners as Record<string, string>).message;
    await expect(reply(noLine)).rejects.toMatchObject({ message: "bad_shape" });
  });

  it("explains a server-side bad_report as an unreadable reply", () => {
    expect(coachFailureKey("502", "bad_report")).toBe("coachWhyReply");
  });
});
