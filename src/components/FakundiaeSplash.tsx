import { useEffect, useRef, type CSSProperties } from "react";
import { usePrefersReducedMotion } from "@/lib/reducedMotion";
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
 *
 * The fade is the browser's own Web Animations API, not Motion: this renders
 * before any lazy chunk, and Motion would add ~40 KB gzip to the first download.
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
  const reduced = usePrefersReducedMotion();
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = setTimeout(() => onDone?.(), reduced ? REDUCED_DONE_MS : DONE_MS);
    return () => clearTimeout(id);
  }, [onDone, reduced]);

  // Same curve as before: Motion's "easeOut" is CSS ease-out.
  useEffect(() => {
    if (reduced || !wrap.current?.animate) return;
    const fade = wrap.current.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: T.fadeDur,
      delay: T.fade,
      easing: "ease-out",
      fill: "forwards",
    });
    return () => fade.cancel();
  }, [reduced]);

  return (
    <div
      ref={wrap}
      style={styles.wrap}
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
    </div>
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
    /* No glow filter: a drop-shadow is clipped to the element's box and read
       as a rectangle standing off the ground. Only the strokes show. */
    lineHeight: 0,
  },
  mark: {
    width: 168,
    height: "auto",
    display: "block",
  },
};
