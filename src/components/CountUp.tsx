import { useLayoutEffect, useRef, useState } from "react";
import { animate, useInView, useReducedMotion } from "motion/react";

interface CountUpProps {
  value: number;
  duration?: number;
  delay?: number;
  /** For numbers inside a translated phrase ("3 Tage in Serie"). */
  format?: (n: number) => string;
  /** Names a number that may be redrawn from scratch (the XP pill after a gain),
   *  so it carries on from what was last on screen instead of from 0. */
  id?: string;
  /** A change replays the count: for numbers that stay on screen across pages. */
  replayKey?: string;
}

/** Last value on screen per id, for as long as the app is open. */
const lastShown = new Map<string, number>();

/**
 * Counts to `value` every time the number comes on screen: scrolled to, or its
 * page opened again. From 0, unless the value changed since it was last shown,
 * then from the old number (30 → 40). The finished text holds the space, so
 * nothing shifts while it counts, and is what screen readers get.
 * Honours reduced motion.
 */
export function CountUp({ value, duration = 0.9, delay = 0, format = String, id, replayKey }: CountUpProps) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref);
  const [shown, setShown] = useState(() => (id ? lastShown.get(id) : undefined) ?? 0);
  /** The last number counted to; kept while off screen to spot a change. */
  const current = useRef(shown);

  // Layout effect: a tab coming back must not flash the final number first.
  useLayoutEffect(() => {
    const show = (v: number) => {
      current.current = v;
      if (id) lastShown.set(id, v);
      setShown(v);
    };
    if (reduced) return show(value);
    if (!inView) {
      if (current.current === value) setShown(0); // ready for the next visit
      return;
    }
    const from = current.current === value ? 0 : current.current;
    show(from);
    const controls = animate(from, value, {
      duration,
      delay,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => show(Math.round(v)),
      onComplete: () => show(value),
    });
    return () => controls.stop();
  }, [value, inView, reduced, duration, delay, id, replayKey]);

  return (
    <span ref={ref} className="inline-grid">
      <span className="sr-only">{format(value)}</span>
      <span aria-hidden="true" className="invisible [grid-area:1/1]">
        {format(value)}
      </span>
      <span aria-hidden="true" className="[grid-area:1/1]">
        {format(reduced ? value : shown)}
      </span>
    </span>
  );
}
