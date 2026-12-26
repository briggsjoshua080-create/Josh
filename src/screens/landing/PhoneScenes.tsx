import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { RecordRing } from "@/components/RecordRing";
import { Icon } from "@/components/Icon";
import type { LandingCopy } from "./copy";

/**
 * The product, shown on a drawn phone. Each screen is built from the app's own
 * pieces (RecordRing, ScoreRing, the lectern type, the card surfaces) so the
 * page shows what the app really looks like, in the visitor's language.
 *
 * Every scene animates only while `active`: the ring fills, the transcript
 * types, the score sweeps, the sentence gets rewritten. Under reduced motion
 * each one shows its finished state.
 */

export type SceneId = 0 | 1;

/** Latches true the first time `active` is true: a scene plays once and then keeps its finished state. */
function usePlayed(active: boolean): boolean {
  const [played, setPlayed] = useState(false);
  useEffect(() => {
    if (active) setPlayed(true);
  }, [active]);
  return played || active;
}

/**
 * Reveal a string letter by letter once played; the whole string under reduced
 * motion. Exported for the feedback tour's rewrite.
 */
export function useTyped(text: string, played: boolean, msPerChar: number, startDelay = 0): string {
  const reduced = useReducedMotion();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!played || reduced) return;
    setN(0);
    let i = 0;
    let tick: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      tick = setInterval(() => {
        i += 1;
        setN(i);
        if (i >= text.length && tick) clearInterval(tick);
      }, msPerChar);
    }, startDelay);
    return () => {
      clearTimeout(start);
      if (tick) clearInterval(tick);
    };
  }, [played, reduced, text, msPerChar, startDelay]);
  if (reduced) return text;
  return text.slice(0, n);
}

function Challenge({ c }: { c: LandingCopy }) {
  return (
    <div className="flex h-full flex-col gap-md">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted">{c.mockDay}</span>
        <span className="inline-flex items-center gap-xs rounded-(--radius-pill) bg-card px-sm py-xs text-xs text-ink tnum">
          <Icon name="flame" size={12} className="text-accent" />3
        </span>
      </div>
      <p className="label-caps">{c.mockChallenge}</p>
      <div className="box box-raised flex flex-col gap-sm p-md">
        <p className="text-xs text-muted">{c.mockScenario}</p>
        <p className="lectern text-base leading-24 text-ink">{c.mockPrompt}</p>
      </div>
      <div className="box flex items-center justify-between gap-sm px-md py-ms">
        <span className="text-xs text-muted">{c.mockWordLabel}</span>
        <span className="lectern text-base italic text-ink">{c.mockWord}</span>
      </div>
      <div className="mt-auto flex min-h-cta items-center justify-center rounded-(--radius-control) bg-patina text-base font-medium text-accent-ink">
        {c.mockStart}
      </div>
    </div>
  );
}

function Recording({ c, active }: { c: LandingCopy; active: boolean }) {
  const reduced = useReducedMotion();
  const played = usePlayed(active);
  const [elapsed, setElapsed] = useState(reduced ? 31 : 0);
  useEffect(() => {
    if (!played || reduced) return;
    const id = setInterval(() => setElapsed((e) => (e >= 31 ? e : e + 1)), 80);
    return () => clearInterval(id);
  }, [played, reduced]);
  const typed = useTyped(c.mockTranscript, played, 18, 200);

  return (
    <div className="flex h-full flex-col items-center gap-lg">
      <div className="flex items-center gap-sm self-start text-xs text-muted">
        <span className="rec-pulse inline-block size-dot rounded-(--radius-pill) bg-bole" />
        {c.mockRecording}
      </div>
      <div className="spotlight-glow rounded-(--radius-pill)" style={{ ["--level" as string]: active ? 0.6 : 0 }}>
        <RecordRing elapsed={elapsed} ideal={[25, 45]} maxSec={60} size={168} />
      </div>
      <p className="lectern min-h-[7.5rem] w-full text-base leading-24 text-ink">
        {typed}
        <span className="rec-pulse ml-xs inline-block h-md w-hair translate-y-xs bg-accent align-baseline" />
      </p>
      <div className="mt-auto flex size-cta items-center justify-center rounded-(--radius-pill) bg-primary text-vellum">
        <Icon name="stop" size={20} />
      </div>
    </div>
  );
}

function Screen({ scene, c, active }: { scene: SceneId; c: LandingCopy; active: boolean }) {
  switch (scene) {
    case 0:
      return <Challenge c={c} />;
    case 1:
      return <Recording c={c} active={active} />;
  }
}

/** A drawn phone. Its outer radius is artwork, not UI; the screen's inner radius is smaller. */
export function Phone({ children, className = "", bare = false }: { children: ReactNode; className?: string; bare?: boolean }) {
  return (
    <div className={`landing-phone ${className}`} aria-hidden="true">
      <div className={bare ? "landing-phone-screen landing-phone-screen-bare" : "landing-phone-screen"}>
        <div className="landing-phone-notch" />
        {children}
      </div>
    </div>
  );
}

/** One scene on its own phone (the phone-width layout). */
export function ScenePhone({ scene, c, active }: { scene: SceneId; c: LandingCopy; active: boolean }) {
  return (
    <Phone>
      <Screen scene={scene} c={c} active={active} />
    </Phone>
  );
}

/** One phone whose screen changes with the scene (the wide layout, kept in view while scrolling). */
export function StickyPhone({ scene, c }: { scene: SceneId; c: LandingCopy }) {
  return (
    <Phone>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={scene}
          className="h-full"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        >
          <Screen scene={scene} c={c} active />
        </motion.div>
      </AnimatePresence>
    </Phone>
  );
}
