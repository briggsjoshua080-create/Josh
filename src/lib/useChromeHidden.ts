import { useEffect, useState } from "react";

/** The page must be this far down before the bars may hide. */
const NEAR_TOP = 64;
/** Within this distance of the end of the page the bars always show. */
const NEAR_END = 48;
/** Distance travelled in one direction before the bars react (filters jitter). */
const STEP = 12;
const FIELD = "input:not([type=checkbox],[type=radio],[type=range]), textarea";

export interface ChromeState {
  hidden: boolean;
  /** Distance travelled in the current direction (positive = down). */
  run: number;
}

/** Pure step function, so the behaviour can be unit-tested without a browser. */
export function nextChrome(prev: ChromeState, dy: number, y: number, max: number): ChromeState {
  // Top of the page, end of the page and iOS rubber-banding all show the bars.
  if (y < NEAR_TOP || max - y < NEAR_END) return { hidden: false, run: 0 };
  // A change of direction starts counting again from zero.
  const run = Math.sign(dy) === Math.sign(prev.run) ? prev.run + dy : dy;
  if (run > STEP) return { hidden: true, run };
  if (run < -STEP) return { hidden: false, run };
  return { hidden: prev.hidden, run };
}

/**
 * True while the header and tab bar should slide out of the way: scrolling
 * down hides them, scrolling up brings them back. `disabled` keeps them
 * pinned (recording, desktop, screens without a bar).
 */
export function useChromeHidden(disabled: boolean): boolean {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (disabled) return;
    let last = window.scrollY;
    let raf = 0;
    let state: ChromeState = { hidden: false, run: 0 };

    const frame = () => {
      raf = 0;
      const y = Math.max(0, window.scrollY);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      state = nextChrome(state, y - last, y, max);
      last = y;
      setHidden(state.hidden);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    // Typing: give the keyboard the room, and bring the bars back afterwards.
    const onFocusIn = (e: FocusEvent) => {
      if ((e.target as Element).matches?.(FIELD)) setHidden(true);
    };
    const onFocusOut = (e: FocusEvent) => {
      if ((e.target as Element).matches?.(FIELD)) {
        state = { hidden: false, run: 0 };
        setHidden(false);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      cancelAnimationFrame(raf);
      setHidden(false);
    };
  }, [disabled]);

  return !disabled && hidden;
}
