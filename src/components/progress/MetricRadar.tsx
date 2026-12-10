import { useMemo, useRef, useState, type MouseEvent } from "react";
import type { Plugin } from "chart.js";
import { Radar } from "react-chartjs-2";
import type { Chart as ChartJS, ChartOptions } from "chart.js";
import { useReducedMotion } from "motion/react";
import { useI18n } from "@/lib/i18n";
import { METRIC_KEYS, type EightScores, type MetricKey } from "@/lib/types";
import { METRIC_META } from "@/lib/metricMeta";
import { letterGrade } from "@/lib/grade";
import { scoreColorVar } from "@/lib/scoreColor";
import { resolveScoreColor, resolveToken } from "@/lib/charts";
import { GradeLetter } from "@/components/GradeLetter";
import { space } from "@/lib/spacing";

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

/** Append an alpha channel to a resolved #rrggbb token for canvas fills. */
function withAlpha(hex: string, alpha: number): string {
  const a = Math.round(alpha * 255)
    .toString(16)
    .padStart(2, "0");
  return hex.length === 7 ? `${hex}${a}` : hex;
}

/**
 * The speaking profile, shared by two screens: on Feedback it draws
 * this session against the one before, on Progress it draws the running average
 * against the latest session. Tap an axis (or a pill) for that metric's score,
 * grade, movement and coach line.
 *
 * Chart.js limit, accepted per spec: pointLabels cannot style the two lines
 * of one label independently, so both lines render uniform gold.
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
  const chartRef = useRef<ChartJS<"radar"> | null>(null);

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

  /*
   * Where Chart.js drew each axis label, in canvas pixels. The labels are the
   * controls: an invisible button sits on each one. There used to be a second
   * row of eight pill buttons under the chart repeating the same names — the
   * profile showed every metric three times (label, pill, detail card).
   */
  const [labelBoxes, setLabelBoxes] = useState<{ x: number; y: number; w: number; h: number }[]>([]);
  const labelPlugin = useMemo<Plugin<"radar">>(
    () => ({
      id: "labelHitboxes",
      afterDraw(chart) {
        const scale = chart.scales.r as unknown as {
          getPointLabelPosition?: (i: number) => { left: number; top: number; right: number; bottom: number };
        };
        if (!scale.getPointLabelPosition) return;
        const next = keys.map((_, i) => {
          const b = scale.getPointLabelPosition!(i);
          return { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2, w: b.right - b.left, h: b.bottom - b.top };
        });
        setLabelBoxes((prev) =>
          prev.length === next.length &&
          prev.every((p, i) => Math.abs(p.x - next[i].x) < 0.5 && Math.abs(p.y - next[i].y) < 0.5)
            ? prev
            : next,
        );
      },
    }),
    [keys],
  );

  const colors = useMemo(
    () => ({
      gold: resolveToken("--fakundiae-gold"),
      bronze: resolveToken("--fakundiae-bronze"),
      obsidian: resolveToken("--fakundiae-obsidian"),
      wineShadow: resolveToken("--fakundiae-wine-shadow"),
      vellum: resolveToken("--fakundiae-vellum"),
    }),
    [],
  );

  if (!primary) {
    return (
      <p className="box-border py-xl text-center text-sm text-claret-light" style={{ overflowWrap: "break-word" }}>
        {t("radarEmpty")}
      </p>
    );
  }

  /**
   * null, not 0. An offline session scores only pace and fluency (see
   * types.ts), and mapping the other six to 0 drew them at the origin AND
   * coloured them with the 0-score band — six red dots telling the user they
   * scored nothing on clarity, structure, word power, conciseness and
   * engagement, none of which was measured. Chart.js renders null as a gap,
   * which is the truth. The rest of this component already handled null
   * correctly; the canvas was the only place that didn't.
   */
  const values = keys.map((key) => primary[key]);
  const shortNames = keys.map((key) => t(METRIC_META[key].shortKey));

  const datasets = [
    {
      label: "primary",
      data: values,
      borderColor: colors.gold,
      borderWidth: 2,
      fill: true,
      backgroundColor: withAlpha(colors.gold, 0.16),
      // A scored point keeps its band colour; an unscored one gets no marker at
      // all, so absence never reads as a bad result.
      pointRadius: keys.map((key) => (primary[key] === null ? 0 : 5)),
      pointHoverRadius: keys.map((key) => (primary[key] === null ? 0 : 8)),
      pointBackgroundColor: keys.map((key) => {
        const v = primary[key];
        return v === null ? "transparent" : resolveScoreColor(v);
      }),
      pointBorderColor: colors.obsidian,
      pointBorderWidth: 2,
      order: 1,
    },
    ...(overlay
      ? [
          {
            label: "overlay",
            data: keys.map((key) => overlay[key] ?? null),
            borderColor: colors.bronze,
            borderWidth: 1.5,
            borderDash: [4, 4],
            fill: true,
            backgroundColor: withAlpha(colors.bronze, 0.1),
            pointRadius: 0,
            pointHoverRadius: 0,
            order: 2,
          },
        ]
      : []),
  ];

  const options: ChartOptions<"radar"> = {
    responsive: true,
    // A square canvas (the wrapper is aspect-square) keeps the polygon
    // concentric; with a free aspect ratio, unequal label widths pull its
    // optical centre sideways.
    maintainAspectRatio: true,
    aspectRatio: 1,
    // Symmetric padding so the widest label ("Confidence") can't steal radius
    // from one side only.
    layout: { padding: { top: space.sm, bottom: space.sm, left: space.md, right: space.md } },
    animation: reduced
      ? false
      : {
          duration: 900,
          easing: "easeOutExpo",
          // Ghost settles in after the main polygon has expanded.
          delay: (ctx) => (ctx.datasetIndex === 1 ? 900 : 0),
        },
    plugins: { tooltip: { enabled: false } },
    scales: {
      r: {
        min: 0,
        max: 100,
        ticks: { display: false, stepSize: 25 },
        grid: { color: colors.wineShadow },
        angleLines: { color: colors.wineShadow },
        pointLabels: {
          padding: space.sm,
          // The selected axis reads brighter and bolder: it is the one the
          // detail card below is about.
          color: (ctx) => (keys[ctx.index] === selected ? colors.vellum : colors.gold),
          font: (ctx) => ({ size: 11, weight: keys[ctx.index] === selected ? "bold" : "normal" }),
          callback: (_label, index) => [shortNames[index], String(primary[keys[index]] ?? "–")],
        },
      },
    },
  };

  const handleClick = (event: MouseEvent<HTMLCanvasElement>) => {
    const chart = chartRef.current;
    if (!chart) return;
    const elements = chart.getElementsAtEventForMode(event.nativeEvent, "nearest", { intersect: false }, false);
    const first = elements[0];
    if (first) setSelected(keys[first.index]);
  };

  const detail = buildDetail(selected, primary, overlay, oneLiners, deltaOf);

  return (
    <div className="box-border w-full">
      {/* Custom HTML legend — the built-in one is not registered. A legend
          with one entry explains nothing, so it only appears with a comparison. */}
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
        <div className="relative aspect-square w-full">
          {/* The canvas carries role="img" from react-chartjs-2 and is opaque to
              screen readers, so it needs a name that states the actual scores.
              The label buttons below are the keyboard-operable path to the same data. */}
          <Radar
            ref={chartRef}
            data={{ labels: shortNames, datasets }}
            options={options}
            plugins={[labelPlugin]}
            onClick={handleClick}
            aria-label={`${primaryLabel}: ${keys.map((key) => {
              const v = primary[key];
              return `${t(METRIC_META[key].nameKey)} ${v === null ? t("radarUnscored") : v}`;
            }).join(", ")}`}
          />
          {/* Tap targets over the axis labels: the keyboard and screen-reader
              path to each metric, and at least 44px for a thumb. */}
          {labelBoxes.map((box, i) => {
            const key = keys[i];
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
                  left: box.x,
                  top: box.y,
                  width: Math.max(44, box.w + 12),
                  height: Math.max(44, box.h + 8),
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
