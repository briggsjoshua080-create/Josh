import { beforeEach, describe, expect, it, vi } from "vitest";
import { markEntry, mayEnterApp } from "@/lib/appEntry";

describe("app entry", () => {
  beforeEach(() => {
    // The suite runs in plain Node, which has no sessionStorage.
    const store = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
  });

  it("turns away a visitor who did not come through the website", () => {
    expect(mayEnterApp({ signedIn: false, installed: false })).toBe(false);
  });

  it("lets in a visitor who saw the landing page in this tab", () => {
    markEntry();
    expect(mayEnterApp({ signedIn: false, installed: false })).toBe(true);
  });

  it("always lets in signed-in devices and installed apps", () => {
    expect(mayEnterApp({ signedIn: true, installed: false })).toBe(true);
    expect(mayEnterApp({ signedIn: false, installed: true })).toBe(true);
  });
});
