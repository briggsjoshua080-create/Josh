import { useEffect, useState } from "react";

/** How long a wait may last before it needs a visible loading sign. */
export const SLOW_MS = 2000;

/**
 * True once `active` has stayed true for `delayMs` without a break.
 *
 * Quick work stays calm (no spinner flashing for 300 ms), but anything slower
 * than two seconds gets an animated sign, so a long wait never looks like the
 * app froze. Turning `active` off resets the clock.
 */
export function useSlow(active: boolean, delayMs: number = SLOW_MS): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) return;
    const id = setTimeout(() => setSlow(true), delayMs);
    return () => {
      clearTimeout(id);
      setSlow(false);
    };
  }, [active, delayMs]);
  return active && slow;
}
