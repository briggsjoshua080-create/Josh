/**
 * Whether the user's history is exposed to the browser's storage clean-up.
 *
 * In a Safari *tab* (not added to the Home Screen) WebKit deletes a site's
 * storage after seven days without a visit, and persistent storage is rarely
 * granted there. With no accounts and no backup, that is the user's whole
 * history gone. Installed to the Home Screen, it is kept.
 */

const DISMISS_KEY = "fakundiae.installNudgeDismissedAt";
/** A dismissed nudge comes back after this long: the risk hasn't gone away. */
export const NUDGE_SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;

/** Running as an installed app (Home Screen / installed PWA), not a browser tab. */
export function isStandalone(): boolean {
  try {
    if ((navigator as Navigator & { standalone?: boolean }).standalone) return true;
    return window.matchMedia?.("(display-mode: standalone)").matches ?? false;
  } catch {
    return false;
  }
}

/** iPhone/iPad (iPadOS reports itself as a Mac with touch). */
export function isAppleMobile(): boolean {
  try {
    const ua = navigator.userAgent;
    return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  } catch {
    return false;
  }
}

export function nudgeSnoozed(now = Date.now()): boolean {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY));
    return Number.isFinite(at) && at > 0 && now - at < NUDGE_SNOOZE_MS;
  } catch {
    return false;
  }
}

export function snoozeNudge(now = Date.now()): void {
  try {
    localStorage.setItem(DISMISS_KEY, String(now));
  } catch {
    /* storage blocked: it simply shows again next time */
  }
}

/** Show the nudge: there is history to lose, it isn't protected, and it isn't snoozed. */
export function shouldNudgeInstall(p: {
  standalone: boolean;
  persisted: boolean | null;
  sessionCount: number;
  snoozed: boolean;
}): boolean {
  return !p.standalone && p.persisted !== true && p.sessionCount > 0 && !p.snoozed;
}
