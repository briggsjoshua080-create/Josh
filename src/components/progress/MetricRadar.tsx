import { useEffect, useMemo, useRef, useState } from "react";
import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform, type MotionValue } from "motion/react";
import { useI18n } from "@/lib/i18n";
import { METRIC_KEYS, type EightScores, type MetricKey } from "@/lib/types";
import { METRIC_META } from "@/lib/metricMeta";
import { letterGrade } from "@/lib/grade";
import { scoreColorVar } from "@/lib/scoreColor";
import { GradeLetter } from "@/components/GradeLetter";

interface MetricRadarProps {
  /** The solid, filled polygon. null renders the empty state. */
  primary: EightScores | null;
  /** The dashed ghost drawn over it. Omitted when there is nothing to compare. */
  overlay?: EightScores | null;
  /** Legend text for each series. */
  primaryLabel: string;
  overlayLabel?: string;
  /** Caption on the delta in the detail card, e.g. "vs last session". */
  deltaLabel: string;
  /**
   * Which series the delta is measured *from*, so the sign always reads the way
   * the screen means it: Feedback wants "this session − previous" (primary),
   * Progress wants "latest − average" (overlay).
   */
  deltaOf?: "primary" | "overlay";
  /** Per-metric coach sentences to show under the selected axis. */
  oneLiners?: Partial<Record<MetricKey, string>>;
}

/**
 * The speaking profile, shared by two screens: on Feedback it draws
 * this session against the one before, on Progress it draws the running average
 * against the latest session. Tap an axis (or a pill) for that metric's score,
 * grade, movement and coach line.
 *
 * Drawn in SVG, the same way as the landing page's feedback tour, so the two
 * move alike: the web draws itself, the gold shape opens out one axis after
 * the other like a wave, then the dashed outline arrives and each label shows
 * how far its axis moved. It plays when the chart scrolls into view.
 */
/** Shared with the skeleton below so the two can't drift apart. */
const RADAR_CANVAS_WRAPPER = "mx-auto w-full max-w-[336px] py-md";

/**
 * Placeholder with the same footprint as the real radar.
 *
 * A fixed-height skeleton was ~250px shorter than what replaced it, so the page
 * lurched when the report landed. Mirroring the structure — square canvas, pill
 * row, detail card — keeps them in step even if the layout changes.
 */
export function MetricRadarSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="skeleton mx-auto h-md w-[192px]" />
      <div className={RADAR_CANVAS_WRAPPER}>
        <div className="skeleton aspect-square w-full rounded-(--radius-card)" />
      </div>
      <div className="flex flex-wrap justify-center gap-sm">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="skeleton h-tap w-mic rounded-(--radius-pill)" />
        ))}
      </div>
      <div className="skeleton mt-md h-[112px] rounded-(--radius-card)" />
    </div>
  );
}

/* ——— Geometry: one 256-wide square, centre (128,128) ——— */
const VB = 256;
const C = VB / 2;
const R = 80;
const LABEL_R = R + 12;

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOut = (x: number) => 1 - (1 - x) ** 3;

const angleOf = (i: number, n: number) => -Math.PI / 2 + (2 * Math.PI * i) / n;
const pointAt = (i: number, n: number, v: number): [number, number] => [
  C + ((R * v) / 100) * Math.cos(angleOf(i, n)),
  C + ((R * v) / 100) * Math.sin(angleOf(i, n)),
];
/** A closed shape through the scored axes; an unscored axis is skipped, not drawn at 0. */
function shapePath(vals: (number | null)[]): string {
  const n = vals.length;
  let d = "";
  vals.forEach((v, i) => {
    if (v === null) return;
    const [x, y] = pointAt(i, n, v);
    d += `${d ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  return d ? `${d}Z` : "";
}
const ringPath = (n: number, v: number) => shapePath(Array.from({ length: n }, () => v));

/** How far axis i has opened (0 → 1) while the reveal runs: a wave around the web. */
function grow(reveal: number, i: number, n: number): number {
  const u = clamp01((reveal - 0.22) / 0.62);
  return easeOut(clamp01((u - (i / n) * 0.5) / 0.5));
}

const fmtDelta = (d: number) => (d > 0 ? `+${d}` : d < 0 ? `−${-d}` : "±0");

const SELECT_MIN = 44;

/** Everything the radar draws, as a plain-data description of one chart. */
interface RadarDraw {
  keys: MetricKey[];
  names: string[];
  now: (number | null)[];
  prev: (number | null)[] | null;
  deltas: (number | null)[];
}

function Vertex({ reveal, i, draw }: { reveal: MotionValue<number>; i: number; draw: RadarDraw }) {
  const n = draw.keys.length;
  const v = draw.now[i];
  const cx = useTransform(reveal, (r) => pointAt(i, n, (v ?? 0) * grow(r, i, n))[0]);
  const cy = useTransform(reveal, (r) => pointAt(i, n, (v ?? 0) * grow(r, i, n))[1]);
  const o = useTransform(reveal, (r) => clamp01((grow(r, i, n) - 0.6) / 0.4));
  if (v === null) return null;
  return (
    <motion.circle
      r={3.25}
      style={{ cx, cy, opacity: o }}
      fill={scoreColorVar(v)}
      stroke="var(--fakundiae-obsidian)"
      strokeWidth={1.5}
    />
  );
}

function AxisLabel({
  reveal,
  ghost,
  i,
  draw,
  selected,
}: {
  reveal: MotionValue<number>;
  ghost: MotionValue<number>;
  i: number;
  draw: RadarDraw;
  selected: boolean;
}) {
  const n = draw.keys.length;
  const a = angleOf(i, n);
  const x = C + LABEL_R * Math.cos(a);
  const y = C + LABEL_R * Math.sin(a);
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const anchor = cos > 0.3 ? "start" : cos < -0.3 ? "end" : "middle";
  // Labels above the centre sit above their spoke, the rest below it.
  const y0 = sin < -0.3 ? y - 10 : y + (Math.abs(sin) < 0.3 ? -3 : 4);
  const nameO = useTransform(reveal, (r) => easeOut(clamp01((r - 0.2) / 0.2)));
  const valO = useTransform(reveal, (r) => clamp01((grow(r, i, n) - 0.7) / 0.3));
  const delta = draw.deltas[i];
  return (
    <g textAnchor={anchor} fontSize={9}>
      <motion.text
        x={x}
        y={y0}
        fill={selected ? "var(--fakundiae-vellum)" : "var(--fakundiae-gold)"}
        fontWeight={selected ? 700 : 400}
        style={{ opacity: nameO }}
      >
        {draw.names[i]}
      </motion.text>
      <text x={x} y={y0 + 11} className="tnum">
        <motion.tspan fill="var(--fakundiae-vellum)" fontWeight={600} style={{ opacity: valO }}>
          {draw.now[i] ?? "–"}
        </motion.tspan>
        {delta !== null && (
          <motion.tspan
            dx={3}
            fontSize={8}
            fill={delta >= 0 ? "var(--fakundiae-verdigris)" : "var(--fakundiae-bole-light)"}
            style={{ opacity: ghost }}
          >
            {fmtDelta(delta)}
          </motion.tspan>
        )}
      </text>
    </g>
  );
}

/** The solid shape and its vertices; replays only when the scores themselves change. */
function NowShape({ reveal, draw }: { reveal: MotionValue<number>; draw: RadarDraw }) {
  const n = draw.keys.length;
  const d = useTransform(reveal, (r) => shapePath(draw.now.map((v, i) => (v === null ? null : v * grow(r, i, n)))));
  const fillO = useTransform(reveal, (r) => 0.16 * grow(r, n - 1, n));
  return (
    <>
      <motion.path d={d} fill="var(--fakundiae-gold)" stroke="var(--fakundiae-gold)" strokeWidth={2} strokeLinejoin="round" style={{ fillOpacity: fillO }} />
      {draw.now.map((_, i) => (
        <Vertex key={draw.keys[i]} reveal={reveal} i={i} draw={draw} />
      ))}
    </>
  );
}

/** The dashed outline: it grows out from the middle and settles into place once it arrives. */
function GhostShape({ ghost, vals }: { ghost: MotionValue<number>; vals: (number | null)[] }) {
  const d = useTransform(ghost, (g) => shapePath(vals.map((v) => (v === null ? null : v * lerp(0.55, 1, easeOut(g))))));
  return (
    <motion.path
      d={d}
      fill="var(--fakundiae-bronze)"
      fillOpacity={0.1}
      stroke="var(--fakundiae-bronze)"
      strokeWidth={1.5}
      strokeDasharray="4 4"
      strokeLinejoin="round"
      style={{ opacity: ghost }}
    />
  );
}

export function MetricRadar({
  primary,
  overlay,
  primaryLabel,
  overlayLabel,
  deltaLabel,
  deltaOf = "primary",
  oneLiners,
}: MetricRadarProps) {
  const { t } = useI18n();
  const reduced = useReducedMotion();

  /**
   * The axes this profile has. A session scored before the content upgrade
   * stores eight metrics and simply has no entry for the two newer ones, so it
   * is drawn as the eight it was scored on rather than with two phantom gaps.
   */
  const keys = useMemo(
    () => (primary ? METRIC_KEYS.filter((k) => primary[k] !== undefined) : [...METRIC_KEYS]),
    [primary],
  );

  const lowest = useMemo(() => {
    if (!primary) return keys[0];
    let worst: MetricKey = keys[0];
    let worstVal = Infinity;
    for (const key of keys) {
      const v = primary[key];
      if (v !== null && v < worstVal) {
        worstVal = v;
        worst = key;
      }
    }
    return worst;
  }, [primary, keys]);
  const [selected, setSelected] = useState<MetricKey>(lowest);
  const reveal = useMotionValue(reduced ? 1 : 0);

  /*
   * One reveal value runs the web, the shape and the labels (0 → 1); a second
   * brings in the dashed outline after them. Both start when the chart is
   * first on screen, so a radar further down the page plays when it is seen,
   * not while it is off-screen. Reduced motion shows the finished chart.
   */
  const box = useRef<HTMLDivElement>(null);
  const seen = useInView(box, { once: true, margin: "0px 0px -15% 0px" });
  const ghost = useMotionValue(reduced ? 1 : 0);
  const web = useWeb(reveal);
  const hasOverlay = !!overlay;
  useEffect(() => {
    if (reduced) {
      reveal.set(1);
      ghost.set(1);
      return;
    }
    if (!seen) return;
    const run = animate(reveal, 1, { duration: 1.7, ease: [0.16, 1, 0.3, 1] });
    return () => run.stop();
  }, [seen, reduced, reveal, ghost]);
  useEffect(() => {
    if (reduced || !hasOverlay || !seen) return;
    // The outline arrives after the shape has opened; if it turns up later (the
    // previous session loads after the report), it arrives as soon as it can.
    const run = animate(ghost, 1, { duration: 0.9, delay: reveal.get() >= 1 ? 0 : 1.35, ease: [0.16, 1, 0.3, 1] });
    return () => run.stop();
  }, [seen, reduced, hasOverlay, ghost, reveal]);

  if (!primary) {
    return (
      <p className="box-border py-xl text-center text-sm text-claret-light" style={{ overflowWrap: "break-word" }}>
        {t("radarEmpty")}
      </p>
    );
  }

  /**
   * null, not 0. An offline session scores only pace and fluency (see
   * types.ts), and drawing the other six at the origin would tell the user they
   * scored nothing on clarity, structure, word power, conciseness and
   * engagement, none of which was measured. An unscored axis is left out of the
   * shape and gets no marker.
   */
  const now = keys.map((key) => primary[key]);
  const prev = overlay ? keys.map((key) => overlay[key] ?? null) : null;
  const draw: RadarDraw = {
    keys,
    names: keys.map((key) => t(METRIC_META[key].shortKey)),
    now,
    prev,
    deltas: keys.map((_, i) => {
      const a = now[i];
      const b = prev ? prev[i] : null;
      if (a === null || b === null) return null;
      return deltaOf === "primary" ? a - b : b - a;
    }),
  };
  // The scores themselves are the identity of the drawing: new scores replay it.
  const sig = now.join(",");
  const ghostSig = prev ? prev.join(",") : "";
  const n = keys.length;
  const rings = [25, 50, 75, 100];
  const detail = buildDetail(selected, primary, overlay, oneLiners, deltaOf);

  return (
    <div className="box-border w-full">
      {/* Custom HTML legend — a legend with one entry explains nothing, so it
          only appears with a comparison. */}
      {overlay && overlayLabel && (
        <div className="flex flex-wrap items-center justify-center gap-x-md gap-y-xs">
          <span className="flex items-center gap-sm text-[11px] leading-16 text-muted">
            <span aria-hidden="true" className="inline-block h-[3px] w-dot rounded-full bg-gold" />
            {primaryLabel}
          </span>
          <span className="flex items-center gap-sm text-[11px] leading-16 text-muted">
            <span aria-hidden="true" className="inline-block h-0 w-dot border-t-2 border-dashed border-bronze" />
            {overlayLabel}
          </span>
        </div>
      )}

      <div className={RADAR_CANVAS_WRAPPER}>
        <div ref={box} className="relative aspect-square w-full">
          <svg
            viewBox={`0 0 ${VB} ${VB}`}
            className="absolute inset-0 size-full overflow-visible"
            role="img"
            aria-label={`${primaryLabel}: ${keys
              .map((key) => {
                const v = primary[key];
                return `${t(METRIC_META[key].nameKey)} ${v === null ? t("radarUnscored") : v}`;
              })
              .join(", ")}`}
          >
            {rings.map((r) => (
              <motion.path key={r} d={ringPath(n, r)} fill="none" stroke="var(--fakundiae-wine-shadow)" strokeWidth={1} style={{ pathLength: web, opacity: web }} />
            ))}
            {keys.map((key, i) => {
              const [x, y] = pointAt(i, n, 100);
              return (
                <motion.path key={key} d={`M${C} ${C}L${x.toFixed(1)} ${y.toFixed(1)}`} stroke="var(--fakundiae-wine-shadow)" strokeWidth={1} style={{ pathLength: web }} />
              );
            })}
            {prev && <GhostShape key={ghostSig} ghost={ghost} vals={prev} />}
            <NowShape key={sig} reveal={reveal} draw={draw} />
            {keys.map((key, i) => (
              <AxisLabel key={key} reveal={reveal} ghost={ghost} i={i} draw={draw} selected={selected === key} />
            ))}
          </svg>
          {/* Tap targets over the axis labels: the keyboard and screen-reader
              path to each metric, and at least 44px for a thumb. */}
          {keys.map((key, i) => {
            const a = angleOf(i, n);
            const cos = Math.cos(a);
            const sin = Math.sin(a);
            const x = C + LABEL_R * cos;
            const y = (sin < -0.3 ? C + LABEL_R * sin - 10 : C + LABEL_R * sin + (Math.abs(sin) < 0.3 ? -3 : 4)) + 8;
            const v = primary[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelected(key)}
                aria-pressed={selected === key}
                aria-label={`${t(METRIC_META[key].nameKey)} ${v === null ? t("radarUnscored") : v}`}
                className="absolute rounded-(--radius-control) bg-transparent"
                style={{
                  left: `${((x + (cos > 0.3 ? 18 : cos < -0.3 ? -18 : 0)) / VB) * 100}%`,
                  top: `${(y / VB) * 100}%`,
                  minWidth: SELECT_MIN,
                  minHeight: SELECT_MIN,
                  transform: "translate(-50%, -50%)",
                }}
              />
            );
          })}
        </div>
      </div>

      <p className="-mt-sm mb-sm text-center text-xs text-muted">{t("radarTapHint")}</p>

      {/* Detail card for the selected axis */}
      <div
        className="snap-section mt-sm box-border rounded-(--radius-control) border border-wine bg-deep-wine p-md"
        style={{ minHeight: 96 }}
      >
        <div className="flex flex-wrap items-baseline gap-x-sm gap-y-xs">
          <span className="text-[15px] leading-20 font-medium text-vellum">{t(METRIC_META[selected].nameKey)}</span>
          {detail.score !== null && (
            <span className="tnum flex items-baseline gap-xs text-[15px] leading-20 font-semibold" style={{ color: detail.color }}>
              {detail.score} · <GradeLetter grade={letterGrade(detail.score)} />
            </span>
          )}
          {detail.delta !== null && (
            <span className={`tnum text-xs ${detail.delta >= 0 ? "text-verdigris" : "text-bole"}`}>
              {detail.delta >= 0 ? "+" : ""}
              {detail.delta} {deltaLabel}
            </span>
          )}
        </div>
        {detail.overlayScore !== null && overlayLabel && (
          <p className="tnum mt-xs text-xs text-claret-light">
            {overlayLabel}: {detail.overlayScore}
          </p>
        )}
        <p
          className={`mt-sm text-[13px] leading-20 ${detail.sentence ? "text-gold" : "text-claret-light"}`}
          style={{ overflowWrap: "anywhere" }}
        >
          {detail.sentence ?? t("metricNoNote")}
        </p>
      </div>
    </div>
  );
}

/** The web of rings and spokes draws itself first: 0 → 1 over the first third of the reveal. */
function useWeb(reveal: MotionValue<number>) {
  return useTransform(reveal, (r) => easeOut(clamp01(r / 0.3)));
}

function buildDetail(
  key: MetricKey,
  primary: EightScores,
  overlay: EightScores | null | undefined,
  oneLiners: Partial<Record<MetricKey, string>> | undefined,
  deltaOf: "primary" | "overlay",
) {
  const score = primary[key] ?? null;
  const overlayScore = overlay?.[key] ?? null;
  const comparable = score !== null && overlayScore !== null;
  return {
    score,
    overlayScore,
    color: score !== null ? scoreColorVar(score) : "var(--text-muted)",
    delta: comparable ? (deltaOf === "primary" ? score - overlayScore : overlayScore - score) : null,
    sentence: oneLiners?.[key] || null,
  };
}
