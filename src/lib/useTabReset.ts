import { useEffect, useRef } from "react";

/** Event the tab bar fires when the active tab is tapped while already at the top. */
export const TAB_RESET_EVENT = "tab:reset";

/**
 * Run `reset` when the user taps the already-active tab a second time
 * (the first tap scrolls to the top). Only the visible tab listens.
 */
export function useTabReset(path: string, reset: () => void): void {
  const fn = useRef(reset);
  useEffect(() => {
    fn.current = reset;
  });
  useEffect(() => {
    const on = (e: Event) => {
      if ((e as CustomEvent<string>).detail === path) fn.current();
    };
    window.addEventListener(TAB_RESET_EVENT, on);
    return () => window.removeEventListener(TAB_RESET_EVENT, on);
  }, [path]);
}
