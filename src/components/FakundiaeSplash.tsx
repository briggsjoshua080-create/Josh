import { useEffect, type CSSProperties } from "react";
import { motion, useReducedMotion, type Transition } from "motion/react";
import { FakundiaeMark } from "./FakundiaeMark";

/**
 * Launch sequence: the mark draws itself — the column top-down, then the
 * orator reaching for it — gold strokes on a deep-wine ground (see
 * FakundiaeMark). Then the overlay fades over the app, which has been booting
 * underneath the whole time. 2.1s to onDone, shown on every launch.
 *
 * Under prefers-reduced-motion the finished mark renders on frame one and
 * hands off in 600ms. The CSS kill switch in theme.css zeroes durations but
 * not delays, so the animated classes are dropped entirely rather than merely
 * shortened.
 */

/** The whole timeline, in ms. One source of truth; the CSS carries no delays. */
const T = {
  /** 10 path groups, 85ms apart, 700ms each. */
  markDraw: 1465,
  /** A beat on the finished mark before the overlay lifts. */
  fade: 1750,
  fadeDur: 350,
} as const;

const DONE_MS = T.fade + T.fadeDur; // 2100
const REDUCED_DONE_MS = 600;

export default function FakundiaeSplash({ onDone }: { onDone?: () => void }) {
  const reduced = useReducedMotion();

  useEffect(() => {
    const id = setTimeout(() => onDone?.(), reduced ? REDUCED_DONE_MS : DONE_MS);
    return () => clearTimeout(id);
  }, [onDone, reduced]);

  const overlay: Transition = {
    duration: T.fadeDur / 1000,
    delay: T.fade / 1000,
    ease: "easeOut",
  };

  return (
    <motion.div
      style={styles.wrap}
      initial={{ opacity: 1 }}
      animate={reduced ? { opacity: 1 } : { opacity: 0 }}
      transition={reduced ? { duration: 0 } : overlay}
      /* Decorative: the app underneath is the real content and its header
         already carries the name. Nothing here is focusable, so no trap.
         A tap ends it early — it plays on every launch, so it must never
         hold up someone in a hurry. */
      aria-hidden="true"
      onClick={() => onDone?.()}
    >
      <div style={styles.markGlow}>
        <FakundiaeMark style={styles.mark} drawing={!reduced} />
      </div>
    </motion.div>
  );
}

const styles: Record<"wrap" | "markGlow" | "mark", CSSProperties> = {
  wrap: {
    position: "fixed",
    inset: 0,
    /* Deeper than the surface ramp's wine so the gold keeps its contrast
       (7.97:1 at centre, 8.76:1 at the rim) — the reference's drama without
       its neutral black. */
    background:
      "radial-gradient(78% 64% at 50% 44%, var(--fakundiae-deep-wine) 0%, color-mix(in srgb, var(--fakundiae-deep-wine) 55%, var(--fakundiae-obsidian)) 58%, var(--fakundiae-obsidian) 100%)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 9999,
  },
  markGlow: {
    /* Centred, no y-offset: functional light, not depth (DESIGN.md § Shape). */
    filter: "drop-shadow(0 0 30px color-mix(in srgb, var(--fakundiae-gold) 24%, transparent))",
    lineHeight: 0,
  },
  mark: {
    width: 168,
    height: "auto",
    display: "block",
  },
};
