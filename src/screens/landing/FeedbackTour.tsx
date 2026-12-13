import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import { scoreColorVar } from "@/lib/scoreColor";
import { letterGrade } from "@/lib/grade";
import { GradeLetter } from "@/components/GradeLetter";
import { Icon } from "@/components/Icon";
import { Phone, useTyped } from "./PhoneScenes";
import type { LandingCopy } from "./copy";

/**
 * The feedback tour: one phone showing the whole feedback screen, and the page's
 * scroll drives it. The section is tall; a frame sticks to the viewport while
 * the visitor scrolls through it, and that scroll becomes one progress value
 * (0 → 1) that everything reads: which caption is on, where the phone's screen
 * has scrolled to, how far the score ring has swept, how much of the radar has
 * grown, and how far the dashed outline has moved from "previous" to "average".
 *
 * Progress goes through one spring first, so a flick of the wheel glides
 * instead of jumping, and scrolling back plays everything in reverse. Under
 * reduced motion the progress snaps to the finished state of each step.
 */

/* ——— The numbers on the mock screen ———
   Axes in the app's radar order (lib/types.ts METRIC_KEYS: delivery, then
   content). Overall 78 is their rounded mean; 6 above the last five sessions. */
const NOW = [72, 70, 76, 66, 84, 86, 81, 74, 79, 83, 80];
const PREV = [75, 62, 71, 64, 78, 80, 73, 70, 77, 76, 74];
const AVG = [70, 58, 66, 61, 72, 75, 70, 66, 71, 72, 70];
const OVERALL = 78;
/** The axis the detail card is about: fluency, the biggest gain. */
const FOCUS = 1;

const N = 6;
/** Share of each step spent moving the phone's screen to the next step. */
const MOVE = 0.22;

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOut = (x: number) => 1 - (1 - x) ** 3;
const easeInOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);

/** Progress through step `beat`, between its local fractions a and b, as 0 → 1. */
function local(t: number, beat: number, a = 0, b = 1): number {
  return clamp01((t - (beat + a) / N) / ((b - a) / N));
}

/** Where each step holds still (the screen moves between holds). */
function hold(i: number): [number, number] {
  return [i === 0 ? 0 : (i + MOVE) / N, i === N - 1 ? 1 : (i + 1 - MOVE) / N];
}

/** The step whose caption shows: it changes halfway through each move. */
function stepAt(t: number): number {
  return Math.max(0, Math.min(N - 1, Math.floor(t * N)));
}

/** Reduced motion: each step's finished state, no in-between. */
function settled(t: number): number {
  return hold(stepAt(t))[1];
}

/* ——— Radar geometry ——— */
const VB = 256;
const C = VB / 2;
const R = 80;
const angle = (i: number) => -Math.PI / 2 + (2 * Math.PI * i) / NOW.length;
const point = (i: number, v: number) => [C + ((R * v) / 100) * Math.cos(angle(i)), C + ((R * v) / 100) * Math.sin(angle(i))];
const shape = (vals: number[]) =>
  vals.map((v, i) => point(i, v).map((n) => n.toFixed(2)).join(" ")).reduce((d, p, i) => `${d}${i ? "L" : "M"}${p}`, "") + "Z";

/** Growth of axis i (0 → 1): the shape opens outward one axis after the other, like a wave. */
function grow(t: number, i: number): number {
  const u = local(t, 1, 0.3, 0.76);
  return easeOut(clamp01((u - i * 0.045) / 0.55));
}
const ghostIn = (t: number) => easeOut(local(t, 2, MOVE, 0.6));
const morph = (t: number) => easeInOut(local(t, 3, MOVE, 0.7));
const fmtDelta = (d: number) => (d > 0 ? `+${d}` : d < 0 ? `−${-d}` : "±0");
const deltaColor = (d: number) => (d >= 0 ? "var(--fakundiae-verdigris)" : "var(--fakundiae-bole-light)");

/** Two texts in one grid cell; `mix` crossfades from a to b. */
function Swap({ a, b, mix, className = "" }: { a: ReactNode; b: ReactNode; mix: MotionValue<number>; className?: string }) {
  const oa = useTransform(mix, (m) => 1 - m);
  return (
    <span className={`grid ${className}`}>
      <motion.span className="col-start-1 row-start-1" style={{ opacity: oa }}>
        {a}
      </motion.span>
      <motion.span className="col-start-1 row-start-1" style={{ opacity: mix }}>
        {b}
      </motion.span>
    </span>
  );
}

function Vertex({ t, i }: { t: MotionValue<number>; i: number }) {
  const cx = useTransform(t, (v) => point(i, NOW[i] * grow(v, i))[0]);
  const cy = useTransform(t, (v) => point(i, NOW[i] * grow(v, i))[1]);
  const o = useTransform(t, (v) => clamp01((grow(v, i) - 0.6) / 0.4));
  return (
    <motion.circle
      r={i === FOCUS ? 4.5 : 3.25}
      style={{ cx, cy, opacity: o }}
      fill={scoreColorVar(NOW[i])}
      stroke="var(--fakundiae-obsidian)"
      strokeWidth={1.5}
    />
  );
}

function AxisLabel({ t, i, name }: { t: MotionValue<number>; i: number; name: string }) {
  const a = angle(i);
  const x = C + (R + 12) * Math.cos(a);
  const y = C + (R + 12) * Math.sin(a);
  const cos = Math.cos(a);
  const anchor = cos > 0.3 ? "start" : cos < -0.3 ? "end" : "middle";
  // Labels above the centre grow upward, the rest downward, so none overlaps the web.
  const top = Math.sin(a) < -0.3;
  const y0 = top ? y - 10 : y + (Math.abs(Math.sin(a)) < 0.3 ? -3 : 4);
  const nameO = useTransform(t, (v) => easeOut(local(v, 1, MOVE, 0.4)));
  const valO = useTransform(t, (v) => clamp01((grow(v, i) - 0.7) / 0.3));
  const dPrev = NOW[i] - PREV[i];
  const dAvg = NOW[i] - AVG[i];
  const deltaO = useTransform(t, (v) => easeOut(local(v, 2, 0.4, 0.7)));
  const deltaText = useTransform(t, (v) => fmtDelta(morph(v) > 0.5 ? dAvg : dPrev));
  const deltaFill = useTransform(t, (v) => deltaColor(morph(v) > 0.5 ? dAvg : dPrev));
  const focus = i === FOCUS;
  return (
    <g textAnchor={anchor} fontSize={9}>
      <motion.text x={x} y={y0} fill={focus ? "var(--fakundiae-vellum)" : "var(--fakundiae-gold)"} fontWeight={focus ? 600 : 400} style={{ opacity: nameO }}>
        {name}
      </motion.text>
      <text x={x} y={y0 + 11} className="tnum">
        <motion.tspan fill="var(--fakundiae-vellum)" fontWeight={600} style={{ opacity: valO }}>
          {NOW[i]}
        </motion.tspan>
        <motion.tspan dx={3} fontSize={8} style={{ opacity: deltaO, fill: deltaFill }}>
          {deltaText}
        </motion.tspan>
      </text>
    </g>
  );
}

function Radar({ t, c }: { t: MotionValue<number>; c: LandingCopy }) {
  const web = useTransform(t, (v) => easeOut(local(v, 1, MOVE, 0.5)));
  const d = useTransform(t, (v) => shape(NOW.map((n, i) => n * grow(v, i))));
  const fillO = useTransform(t, (v) => 0.16 * grow(v, NOW.length - 1));
  const ghostD = useTransform(t, (v) => {
    const g = ghostIn(v);
    const m = morph(v);
    return shape(PREV.map((p, i) => lerp(p, AVG[i], m) * lerp(0.55, 1, g)));
  });
  const ghostO = useTransform(t, ghostIn);
  const rings = [25, 50, 75, 100];
  return (
    <svg viewBox={`0 0 ${VB} ${VB - 8}`} className="block w-full overflow-visible" aria-hidden="true">
      <g transform="translate(0 -4)">
        {rings.map((r) => (
          <motion.path
            key={r}
            d={shape(NOW.map(() => r))}
            fill="none"
            stroke="var(--fakundiae-wine-shadow)"
            strokeWidth={1}
            style={{ pathLength: web, opacity: web }}
          />
        ))}
        {NOW.map((_, i) => {
          const [x, y] = point(i, 100);
          return (
            <motion.path key={i} d={`M${C} ${C}L${x.toFixed(2)} ${y.toFixed(2)}`} stroke="var(--fakundiae-wine-shadow)" strokeWidth={1} style={{ pathLength: web }} />
          );
        })}
        {/* The comparison outline: previous session, then the running average. */}
        <motion.path
          d={ghostD}
          fill="var(--fakundiae-bronze)"
          fillOpacity={0.1}
          stroke="var(--fakundiae-bronze)"
          strokeWidth={1.5}
          strokeDasharray="4 4"
          strokeLinejoin="round"
          style={{ opacity: ghostO }}
        />
        <motion.path
          d={d}
          fill="var(--fakundiae-gold)"
          stroke="var(--fakundiae-gold)"
          strokeWidth={2}
          strokeLinejoin="round"
          style={{ fillOpacity: fillO }}
        />
        {NOW.map((_, i) => (
          <Vertex key={i} t={t} i={i} />
        ))}
        {c.axes.map((name, i) => (
          <AxisLabel key={name} t={t} i={i} name={name} />
        ))}
      </g>
    </svg>
  );
}

function Ring({ t }: { t: MotionValue<number> }) {
  const size = 148;
  const sw = 6;
  const r = (size - sw) / 2 - 1;
  const sweep = useTransform(t, (v) => easeOut(local(v, 0, 0, 0.55)));
  const value = useTransform(sweep, (s) => s * OVERALL);
  const offset = useTransform(value, (v) => 1 - v / 100);
  const stroke = useTransform(value, (v) => scoreColorVar(v));
  const shown = useTransform(value, (v) => Math.round(v));
  const gradeO = useTransform(sweep, (s) => clamp01((s - 0.85) / 0.15));
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--fakundiae-wine-shadow)" strokeWidth={sw} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={sw}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          style={{ stroke, strokeDashoffset: offset }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-xs">
        <motion.span className="lectern tnum text-[3rem] font-semibold leading-none text-ink">{shown}</motion.span>
        <motion.span style={{ opacity: gradeO }}>
          <GradeLetter grade={letterGrade(OVERALL)} color={scoreColorVar(OVERALL)} className="lectern text-lg leading-none" />
        </motion.span>
      </div>
    </div>
  );
}

/** The feedback screen itself, laid out like Feedback.tsx (score, profile, coach notes). */
function FeedbackScreen({
  t,
  c,
  anchors,
  typed,
}: {
  t: MotionValue<number>;
  c: LandingCopy;
  anchors: React.RefObject<(HTMLElement | null)[]>;
  typed: string;
}) {
  const set = (i: number) => (el: HTMLElement | null) => {
    anchors.current[i] = el;
  };
  const trendO = useTransform(t, (v) => easeOut(local(v, 0, 0.45, 0.7)));
  const m = useTransform(t, (v) => clamp01((morph(v) - 0.35) / 0.3));
  const detailO = useTransform(t, (v) => easeOut(local(v, 1, 0.55, 0.78)));
  const deltaO = useTransform(t, (v) => easeOut(local(v, 2, 0.4, 0.7)));
  const legendO = useTransform(t, ghostIn);
  const dPrev = NOW[FOCUS] - PREV[FOCUS];
  const dAvg = NOW[FOCUS] - AVG[FOCUS];
  return (
    <div className="flex flex-col">
      <section ref={set(0)} className="flex flex-col items-center text-center">
        <p className="self-start text-xs text-muted">{c.mockScenario}</p>
        <div className="mt-md">
          <Ring t={t} />
        </div>
        <motion.p className="tnum mt-sm text-xs font-medium text-verdigris" style={{ opacity: trendO }}>
          {c.fbTrend}
        </motion.p>
        <motion.p className="tnum mt-sm flex flex-wrap justify-center gap-x-ms text-xs text-muted" style={{ opacity: trendO }}>
          <span>
            <b className="font-semibold text-ink">142</b> {c.fbWpm}
          </span>
          <span>
            <b className="font-semibold text-ink">96</b> {c.fbWords}
          </span>
          <b className="font-semibold text-ink">0:41</b>
          <span>
            <b className="font-semibold text-ink">2</b> {c.fbFillers}
          </span>
        </motion.p>
      </section>

      <section ref={set(1)} className="mt-xl">
        <h3 className="label-caps text-[10px]">
          <Swap a={c.fbProfile} b={c.fbProfileAll} mix={m} />
        </h3>
        <motion.div className="mt-sm flex flex-wrap items-center justify-center gap-x-md text-[10px] leading-16 text-muted" style={{ opacity: legendO }}>
          <span className="flex items-center gap-xs">
            <span className="inline-block h-[3px] w-sm rounded-full bg-gold" />
            {c.fbLegendNow}
          </span>
          <span className="flex items-center gap-xs">
            <span className="inline-block h-0 w-sm border-t-2 border-dashed border-bronze" />
            <Swap a={c.fbLegendPrev} b={c.fbLegendAvg} mix={m} />
          </span>
        </motion.div>
        <div className="-mx-sm mt-xs">
          <Radar t={t} c={c} />
        </div>
        <motion.div className="rounded-(--radius-control) border border-wine bg-deep-wine p-ms" style={{ opacity: detailO }}>
          <div className="flex flex-wrap items-baseline gap-x-sm">
            <span className="text-sm font-medium text-vellum">{c.fbDetailName}</span>
            <span className="tnum flex items-baseline gap-xs text-sm font-semibold" style={{ color: scoreColorVar(NOW[FOCUS]) }}>
              {NOW[FOCUS]} · <GradeLetter grade={letterGrade(NOW[FOCUS])} />
            </span>
            <motion.span className="tnum text-[10px] text-verdigris" style={{ opacity: deltaO }}>
              <Swap a={`${fmtDelta(dPrev)} ${c.fbVsPrev}`} b={`${fmtDelta(dAvg)} ${c.fbVsAvg}`} mix={m} />
            </motion.span>
          </div>
          <p className="mt-xs text-xs leading-16 text-gold">{c.fbDetailNote}</p>
        </motion.div>
      </section>

      <section ref={set(2)} className="box mt-md p-ms">
        <h3 className="label-caps text-[10px]">{c.fbSinceTitle}</h3>
        <p className="mt-xs text-xs leading-16 text-muted">{c.fbSince}</p>
      </section>

      <section className="box mt-sm p-ms">
        <h3 className="label-caps text-[10px]">{c.fbWellTitle}</h3>
        <div className="mt-xs flex items-start gap-sm">
          <span className="mt-xs flex size-md shrink-0 items-center justify-center rounded-full bg-patina/15 text-patina-light">
            <Icon name="check" size={10} />
          </span>
          <span>
            <span className="block text-sm font-medium text-ink">{c.fbWellPoint}</span>
            <span className="mt-xs block text-xs leading-16 text-muted">{c.fbWellDetail}</span>
          </span>
        </div>
      </section>

      <section ref={set(3)} className="box mt-sm p-ms">
        <h3 className="label-caps text-[10px]">{c.fbFixTitle}</h3>
        <ol className="mt-xs flex flex-col gap-sm">
          {c.fbFixes.map((f, i) => (
            <li key={f.issue} className="flex items-start gap-sm">
              <span className="tnum shrink-0 text-sm font-semibold text-accent-dim">{i + 1}.</span>
              <span className="min-w-0 text-xs leading-16">
                <span className="block font-medium text-ink">{f.issue}</span>
                <span className="mt-xs block text-muted">{f.action}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section ref={set(4)} className="box box-raised mt-sm flex flex-col gap-sm p-ms">
        <h3 className="label-caps text-[10px]">{c.fbBetterTitle}</h3>
        <p className="quoted-phrase text-xs leading-16 text-faint">{c.mockSaid}</p>
        <p className="lectern min-h-[4.5rem] text-base leading-20 text-ink">{typed}</p>
      </section>
    </div>
  );
}

const PHONE_H = 608;
/** Inside the phone: frame padding (8) top and bottom, and the status strip the content scrolls under. */
const SCREEN_H = PHONE_H - 16;
const STATUS = 44;

export function FeedbackTour({ c }: { c: LandingCopy }) {
  const reduced = useReducedMotion();
  const section = useRef<HTMLElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const caption = useRef<HTMLDivElement>(null);
  const phoneWrap = useRef<HTMLDivElement>(null);
  const anchors = useRef<(HTMLElement | null)[]>([]);

  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });
  const smooth = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.6, restDelta: 0.0005 });
  const snapped = useMotionValue(0);
  useMotionValueEvent(scrollYProgress, "change", (v) => snapped.set(settled(v)));
  const t = reduced ? snapped : smooth;

  const [step, setStep] = useState(0);
  useMotionValueEvent(t, "change", (v) => setStep(stepAt(v)));

  // The rewrite types itself once its step is reached, then stays written.
  const [writing, setWriting] = useState(false);
  useEffect(() => {
    if (step === N - 1) setWriting(true);
  }, [step]);
  const typed = useTyped(c.mockRewrite, writing, 16, 150);

  /* Where the phone's screen stops for each step, measured from the laid-out
     content so German (longer) and English both land right. [start, end] per
     step: the screen also drifts slowly while a step holds. */
  const stops = useRef<[number, number][]>(Array.from({ length: N }, () => [0, 0]));
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const measure = () => {
      const el = content.current;
      const wrap = phoneWrap.current;
      if (!el || !wrap) return;
      const wide = window.matchMedia("(min-width: 1024px)").matches;
      // Wide: the whole phone fits beside the caption. Narrow: the phone keeps its
      // size and runs off the bottom of the frame, like a phone held up to the
      // camera; only the part above the "Get the app" bar counts as screen.
      const next = wide
        ? Math.max(0.6, Math.min(1.2, (window.innerHeight - 64) / PHONE_H))
        : Math.min(1, (window.innerWidth - 32) / 288);
      setScale(next);
      const frameTop = wrap.closest(".landing-tour-frame")?.getBoundingClientRect().top ?? 0;
      const wrapTop = wrap.getBoundingClientRect().top - frameTop;
      const visible = wide
        ? SCREEN_H
        : Math.max(240, Math.min(SCREEN_H, (window.innerHeight - 88 - wrapTop) / next - 16));
      const max = Math.max(0, el.scrollHeight - visible);
      const top = (i: number) => {
        const a = anchors.current[i];
        return a ? Math.min(max, Math.max(0, a.offsetTop - STATUS - 12)) : 0;
      };
      const radar = anchors.current[1];
      const radarStop = radar ? Math.min(max, Math.max(0, radar.offsetTop - STATUS - 4)) : 0;
      const fixes = anchors.current[3];
      const coachEnd = fixes ? Math.min(max, Math.max(top(2), fixes.offsetTop + fixes.offsetHeight - visible + 24)) : top(2);
      stops.current = [
        [0, 0],
        [radarStop, radarStop],
        [radarStop, radarStop],
        [radarStop, radarStop],
        [top(2), coachEnd],
        [top(4), Math.max(top(4), max)],
      ];
      t.set(t.get());
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (content.current) ro.observe(content.current);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [c, t]);

  const y = useTransform(t, (v) => {
    const s = stops.current;
    for (let i = 0; i < N; i++) {
      const [h0, h1] = hold(i);
      if (v <= h1) {
        if (v >= h0) return -lerp(s[i][0], s[i][1], h1 > h0 ? (v - h0) / (h1 - h0) : 1);
        const [, p1] = hold(i - 1);
        return -lerp(s[i - 1][1], s[i][0], easeInOut((v - p1) / (h0 - p1)));
      }
    }
    return -s[N - 1][1];
  });

  return (
    <section
      ref={section}
      className="landing-tour relative"
      style={{ ["--tour-steps" as string]: N }}
      aria-labelledby="tour-title"
    >
      <div className="landing-tour-frame">
        <div className="landing-wrap grid h-full grid-rows-[auto_1fr] items-start gap-md pt-lg lg:grid-cols-[minmax(0,30rem)_auto] lg:grid-rows-1 lg:items-center lg:justify-center lg:gap-x-3xl lg:pt-0">
          <div ref={caption} className="flex max-w-[30rem] flex-col gap-ms lg:gap-lg">
            <h2 id="tour-title" className="label-caps">
              {c.tourTitle}
            </h2>
            {/* Every caption sits in one grid cell, so the column keeps the height of the longest. */}
            <ol className="grid">
              {c.tour.map((beat, i) => (
                <motion.li
                  key={beat.title}
                  className="col-start-1 row-start-1 flex flex-col gap-sm"
                  initial={false}
                  animate={{ opacity: step === i ? 1 : 0, y: step === i ? 0 : step > i ? -12 : 12 }}
                  transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                  aria-current={step === i ? "step" : undefined}
                  aria-hidden={step !== i}
                >
                  <h3 className="lectern text-xl leading-28 text-ink lg:text-3xl lg:leading-32">{beat.title}</h3>
                  <p className="text-sm leading-20 text-muted lg:text-lg lg:leading-28">{beat.body}</p>
                </motion.li>
              ))}
            </ol>
            <div className="flex items-center gap-xs" role="img" aria-label={c.tourProgress.replace("{n}", String(step + 1)).replace("{k}", String(N))}>
              {c.tour.map((beat, i) => (
                <span key={beat.title} className="h-[2px] w-lg overflow-hidden rounded-full bg-wine-shadow">
                  <motion.span
                    className="block h-full origin-left bg-accent"
                    initial={false}
                    animate={{ scaleX: step >= i ? 1 : 0 }}
                    transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                  />
                </span>
              ))}
            </div>
          </div>

          <div ref={phoneWrap} className="flex justify-center" style={{ height: PHONE_H * scale }}>
            <div style={{ transform: `scale(${scale})`, transformOrigin: "top center" }}>
              <Phone bare>
                <motion.div ref={content} className="landing-tour-content" style={{ y }}>
                  <FeedbackScreen t={t} c={c} anchors={anchors} typed={typed} />
                </motion.div>
              </Phone>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
