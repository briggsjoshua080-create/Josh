import { useEffect, useRef, useState } from "react";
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
}

/** Last value on screen per id, for as long as the app is open. */
const lastShown = new Map<string, number>();

/**
 * Counts to `value` when the number is on screen: from 0 the first time, and
 * from the number already showing when it changes (30 → 40, never back to 0).
 * The finished text holds the space, so nothing shifts while it counts, and is
 * what screen readers get. Honours reduced motion.
 */
export function CountUp({ value, duration = 0.9, delay = 0, format = String, id }: CountUpProps) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const [shown, setShown] = useState(() => (id ? lastShown.get(id) : undefined) ?? 0);
  const current = useRef(shown);

  useEffect(() => {
    const show = (v: number) => {
      current.current = v;
      if (id) lastShown.set(id, v);
      setShown(v);
    };
    if (reduced) return show(value);
    if (!inView || current.current === value) return;
    const controls = animate(current.current, value, {
      duration,
      delay,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => show(Math.round(v)),
      onComplete: () => show(value),
    });
    return () => controls.stop();
  }, [value, inView, reduced, duration, delay, id]);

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
