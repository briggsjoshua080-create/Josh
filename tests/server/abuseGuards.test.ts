import { describe, it, expect, vi, afterEach } from "vitest";
import type { IncomingMessage } from "http";
import { isAllowedRequest } from "../../api/feedback";
import { isRateLimited, UNTRUSTED_INPUT_NOTICE } from "../../server/coach";

const req = (headers: Record<string, string>) => ({ headers }) as unknown as IncomingMessage;

describe("isAllowedRequest", () => {
  const json = { "content-type": "application/json", host: "app.example.com" };

  it("accepts a same-origin JSON POST", () => {
    expect(isAllowedRequest(req({ ...json, origin: "https://app.example.com" }))).toBe(true);
  });
  it("rejects a request with no Origin (curl / scripts)", () => {
    expect(isAllowedRequest(req(json))).toBe(false);
  });
  it("rejects a foreign Origin", () => {
    expect(isAllowedRequest(req({ ...json, origin: "https://evil.example" }))).toBe(false);
  });
  it("rejects a non-JSON content type", () => {
    expect(isAllowedRequest(req({ host: "a.com", origin: "https://a.com", "content-type": "text/plain" }))).toBe(false);
  });
});

describe("isRateLimited with a shared Redis", () => {
  afterEach(() => vi.unstubAllGlobals());
  const env = { UPSTASH_REDIS_REST_URL: "https://redis.test", UPSTASH_REDIS_REST_TOKEN: "t" };
  const mockCounts = (ip: number, day: number) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => [{ result: ip }, { result: 1 }, { result: day }, { result: 1 }],
      })),
    );

  it("allows requests under both limits", async () => {
    mockCounts(1, 1);
    expect(await isRateLimited("1.2.3.4", env)).toBe(false);
  });
  it("blocks an IP over its window limit", async () => {
    mockCounts(21, 21);
    expect(await isRateLimited("1.2.3.4", env)).toBe(true);
  });
  it("blocks everyone once the global daily budget is spent", async () => {
    mockCounts(1, 501);
    expect(await isRateLimited("1.2.3.4", env)).toBe(true);
  });
  it("honours COACH_DAILY_LIMIT", async () => {
    mockCounts(1, 11);
    expect(await isRateLimited("1.2.3.4", { ...env, COACH_DAILY_LIMIT: "10" })).toBe(true);
  });
  it("falls back to the local limiter when Redis is down", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("down"); }));
    expect(await isRateLimited("9.9.9.9", env)).toBe(false);
  });
  it("sends the token only as a Bearer header, never in the URL", async () => {
    mockCounts(1, 1);
    await isRateLimited("1.2.3.4", env);
    const [url, init] = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(String(url)).not.toContain("t?");
    expect((init as RequestInit).headers).toMatchObject({ authorization: "Bearer t" });
  });
});

describe("prompt-injection notice", () => {
  it("tells the model to treat the transcript as untrusted", () => {
    expect(UNTRUSTED_INPUT_NOTICE).toMatch(/untrusted/i);
  });
});
