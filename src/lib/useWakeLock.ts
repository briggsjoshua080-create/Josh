import { useEffect } from "react";

/**
 * Keep the screen on while `active`.
 *
 * People speak hands-free for 45–120 s, and iOS auto-lock can be 30 s (and is
 * forced to 30 s in Low Power Mode), so the screen used to lock mid-speech,
 * taking the microphone with it. The browser releases a wake lock whenever the
 * page is hidden, so it is requested again on return. Where the API is missing
 * (older iOS, Home Screen apps before iOS 18.4) this does nothing and the
 * interruption handling in the recorder takes over.
 */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || typeof navigator === "undefined" || !("wakeLock" in navigator)) return;
    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;

    const acquire = async () => {
      if (document.visibilityState !== "visible" || (sentinel && !sentinel.released)) return;
      try {
        const s = await navigator.wakeLock.request("screen");
        if (cancelled) void s.release().catch(() => {});
        else sentinel = s;
      } catch {
        // Low battery, page not visible, or refused: auto-lock simply applies.
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void acquire();
    };

    void acquire();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      void sentinel?.release().catch(() => {});
    };
  }, [active]);
}
