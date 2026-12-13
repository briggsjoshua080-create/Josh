import { useEffect, useState } from "react";

/**
 * Where a visitor is reading the landing page from, as far as installing goes.
 *
 * Most visitors arrive from a link in a social app, and those apps open links
 * in their own built-in browser, which cannot add a web app to the Home
 * Screen. Those cases come first, so the page can say "open this in Safari /
 * Chrome" before it shows any install steps.
 */
export type InstallContext =
  | "installed"
  | "ios-safari"
  | "ios-browser"
  | "ios-inapp"
  | "android"
  | "android-inapp"
  | "desktop";

/** Built-in browsers of social and messaging apps. `; wv)` is Android's WebView marker. */
const IN_APP =
  /Instagram|FBAN|FBAV|FB_IAB|FBIOS|musical_ly|BytedanceWebview|TikTok|trill_|Snapchat|LinkedInApp|Pinterest|Twitter|Line\/|MicroMessenger|; wv\)/i;

export function installContext(ua: string, touchPoints: number, standalone: boolean): InstallContext {
  if (standalone) return "installed";
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
  const android = /Android/.test(ua);
  const inApp = IN_APP.test(ua);
  if (ios) {
    if (inApp) return "ios-inapp";
    // Every browser on iOS is WebKit; the others announce themselves.
    if (/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua)) return "ios-browser";
    return "ios-safari";
  }
  if (android) return inApp ? "android-inapp" : "android";
  return "desktop";
}

/** The visitor's context, read once from the real browser. */
export function currentInstallContext(): InstallContext {
  try {
    const standalone =
      !!(navigator as Navigator & { standalone?: boolean }).standalone ||
      (window.matchMedia?.("(display-mode: standalone)").matches ?? false);
    return installContext(navigator.userAgent, navigator.maxTouchPoints ?? 0, standalone);
  } catch {
    return "desktop";
  }
}

/** An Android link that reopens the same address in Chrome, out of an in-app browser. */
export function androidIntentUrl(href: string): string {
  const url = new URL(href);
  return `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=${url.protocol.replace(":", "")};package=com.android.chrome;end`;
}

/* ——— Chrome / Edge one-tap install ——— */

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

/**
 * Chrome fires `beforeinstallprompt` once, often before the landing page has
 * rendered, so the listener is attached at startup and the event kept.
 */
export function captureInstallPrompt(): void {
  if (typeof window === "undefined") return;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    listeners.forEach((l) => l());
  });
}

/** The browser's own install dialog, when it offers one; null otherwise. */
export function useInstallPrompt(): (() => Promise<boolean>) | null {
  const [, bump] = useState(0);
  useEffect(() => {
    const l = () => bump((n) => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  if (!deferred) return null;
  const event = deferred;
  return async () => {
    await event.prompt();
    const { outcome } = await event.userChoice;
    deferred = null;
    listeners.forEach((l) => l());
    return outcome === "accepted";
  };
}
