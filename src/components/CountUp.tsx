import { useEffect, useRef, useState } from "react";
import { animate, useInView, useReducedMotion } from "motion/react";

interface CountUpProps {
  value: number;
  duration?: number;
  delay?: number;
  /** For numbers inside a translated phrase ("3 Tage in Serie"). */
  format?: (n: number) => string;
}

/**
 * Counts from 0 to `value` when the number first scrolls into view, and again
 * only if it changes (a kept-alive tab coming back does not replay it).
 * The finished text holds the space, so nothing shifts while it counts, and is
 * what screen readers get. Honours reduced motion.
 */
export function CountUp({ value, duration = 0.9, delay = 0, format = String }: CountUpProps) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const [shown, setShown] = useState(0);
  const done = useRef<number | null>(null);

  useEffect(() => {
    if (reduced || !inView || done.current === value) return;
    const controls = animate(0, value, {
      duration,
      delay,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setShown(Math.round(v)),
      onComplete: () => {
        done.current = value;
        setShown(value);
      },
    });
    return () => controls.stop();
  }, [value, inView, reduced, duration, delay]);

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
