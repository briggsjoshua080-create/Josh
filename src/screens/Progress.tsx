import { CountUp } from "@/components/CountUp";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { useI18n } from "@/lib/i18n";
import { allSessions, recomputeProgress } from "@/lib/db";
import { METRIC_KEYS, NEWER_METRICS, scoreOf, type MetricKey, type Session } from "@/lib/types";
import { METRIC_META } from "@/lib/metricMeta";
import { FilterPill } from "@/components/FilterPill";
import { averageEight, levelForXp, rollingOverall, type ProgressState } from "@/lib/progression";
import { letterGrade } from "@/lib/grade";
import { GradeLetter } from "@/components/GradeLetter";
import { scoreColorVar } from "@/lib/scoreColor";
import { buttonClass } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { friendlyDate, historyTitle } from "@/lib/historyLabel";
import { LoadError } from "@/components/LoadError";
import { TrendChart } from "@/components/TrendChart";
import { MetricRadar } from "@/components/progress/MetricRadar";

export function Progress() {
  const { t, lang } = useI18n();
  const [sessions, setSessions] = useState<Session[] | null>(null);
  const [progress, setProgress] = useState<ProgressState | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Counts every time this tab is shown. The tab stays mounted while hidden
  // (KeepAliveTabs), so the charts are keyed on this to draw themselves again
  // on each visit, not just the first.
  const [visit, setVisit] = useState(0);
  const [trendMetric, setTrendMetric] = useState<"overall" | MetricKey>("overall");

  useEffect(() => {
    let alive = true;
    setVisit((n) => n + 1);
    (async () => {
      try {
        const [loaded, state] = await Promise.all([
          allSessions(),
          // Recompute on entry: cheap, and self-heals after retries or old data.
          recomputeProgress(),
        ]);
        if (!alive) return;
        setSessions(loaded);
        setProgress(state);
      } catch (err) {
        console.error("Progress: failed to load", err);
        if (alive) setFailed(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [attempt]);

  if (failed) {
    return (
      <LoadError
        onRetry={() => {
          setFailed(false);
          setAttempt((n) => n + 1);
        }}
      />
    );
  }
  if (!sessions || !progress) return <ProgressSkeleton />;

  if (sessions.length === 0) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center pt-sm text-center">
        <Icon name="chart" size={40} className="text-faint" />
        <p className="mt-md max-w-(--container-xs) text-base text-muted">{t("emptyProgress")}</p>
        <Link to="/" className={`mt-md ${buttonClass("patina")}`}>
          {t("emptyProgressCta")}
        </Link>
      </div>
    );
  }

  const level = levelForXp(progress.cumulativeXp);

  // Headline aggregates run over ALL sessions ever recorded, not a window.
  const allScores = sessions.map((s) => s.progress?.overallScore ?? s.scores.overall);
  // The letter follows the rolling average of recent sessions, not the latest
  // speech: one 79-or-80 take must not flip the grade the profile shows.
  const recentAvg = rollingOverall(allScores) ?? 0;
  const bestScore = Math.max(...allScores);

  // Radar data: the solid polygon is the average of every scored session, the
  // dashed ghost is the latest one — so the profile reads as a standing shape
  // with today drawn over it. With one session on record the two coincide, so
  // the ghost is dropped rather than doubled.
  const scored = sessions
    .filter((s) => s.progress?.scores)
    .sort((a, b) => a.startedAt - b.startedAt);
  const latest = scored.length > 0 ? scored[scored.length - 1] : null;
  const average = scored.length > 0 ? averageEight(scored.map((s) => s.progress!.scores)) : null;
  // A profile built only from sessions scored before the content upgrade has no
  // Message or Audience focus yet; leave those axes off rather than draw gaps.
  if (average) {
    for (const key of NEWER_METRICS) {
      if (average[key] === null) delete (average as Partial<typeof average>)[key];
    }
  }

  // One point per session that was actually scored on the chosen metric: an
  // offline take or a pre-upgrade session has no value for some metrics and is
  // left out rather than drawn as a zero.
  const trendPoints = sessions.flatMap((s) => {
    const score =
      trendMetric === "overall"
        ? (s.progress?.overallScore ?? s.scores.overall)
        : s.progress?.scores
          ? scoreOf(s.progress.scores, trendMetric)
          : null;
    return score === null ? [] : [{ id: s.id!, score, dateISO: s.dateISO, title: s.promptTitle }];
  });

  return (
    <div className="pt-md lg:pt-0">
      {/* ——— Level hero ——— */}
      <section className="snap-section">
      {/* The streak and total XP live in the header on every screen; this
          block used to repeat both (streak three times on one screen). */}
      <div className="mt-sm">
        <p className="text-xs text-muted">{t("levelLabel", { n: level.level })}</p>
        <h1 className="lectern mt-xs text-3xl text-ink">{level.rank.name[lang]}</h1>
      </div>

      <div className="mt-md">
        <XpBar progress={level.progress} />
        <p className="tnum mt-sm text-xs text-muted">
          {level.nextRank
            ? <CountUp id="xp-to-next" value={level.xpToNext} format={(n) => t("xpToNext", { n, rank: level.nextRank!.name[lang] })} />
            : t("maxRank")}
        </p>
      </div>
      </section>

      {/* ——— Headline aggregates across all sessions ——— */}
      <section className="snap-section mt-xl grid grid-cols-3 gap-md" data-testid="progress-stats">
        <StatTile id="sessions" label={t("sessionsCount")} value={sessions.length} />
        <StatTile id="recent-average" label={t("avgScoreRecent")} value={recentAvg} grade={letterGrade(recentAvg)} />
        <StatTile id="best-score" label={t("bestScore")} value={bestScore} />
      </section>

      {/* ——— Speaking profile radar (replaces the eight-bar list + Focus Point) ——— */}
      <section className="snap-section mt-xl">
        <h2 className="label-caps">{t("radarTitle")}</h2>
        <div className="mt-md">
          <MetricRadar
            key={visit}
            primary={average}
            overlay={scored.length > 1 ? (latest?.progress?.scores ?? null) : null}
            primaryLabel={t("radarLegendAverage")}
            overlayLabel={t("radarLegendLast")}
            deltaLabel={t("metricDeltaVsAvg")}
            deltaOf="overlay"
            oneLiners={latest?.report?.oneLiners}
          />
        </div>
      </section>

      {/* Trend: the overall score, or any single metric */}
      {sessions.length >= 2 && (
        <section className="snap-section mt-xl border-t hairline pt-lg">
          <h2 className="label-caps">{t("trendTitle")}</h2>
          <div className="mt-sm flex gap-sm overflow-x-auto pb-xs" role="group" aria-label={t("trendPickMetric")}>
            <FilterPill active={trendMetric === "overall"} onClick={() => setTrendMetric("overall")}>
              {t("overall")}
            </FilterPill>
            {METRIC_KEYS.map((key) => (
              <FilterPill key={key} active={trendMetric === key} onClick={() => setTrendMetric(key)}>
                {t(METRIC_META[key].shortKey)}
              </FilterPill>
            ))}
          </div>
          <div className="mt-sm">
            {trendPoints.length >= 2 ? (
              <TrendChart
                key={`${trendMetric}-${visit}`}
                points={trendPoints}
                metric={trendMetric === "overall" ? undefined : t(METRIC_META[trendMetric].nameKey)}
              />
            ) : (
              <p className="py-xl text-center text-base text-muted">{t("trendMetricFew")}</p>
            )}
          </div>
        </section>
      )}

      {/* History */}
      <section className="snap-section mt-xl">
        <h2 className="label-caps">{t("historyTitle")}</h2>
        <ul className="mt-sm flex flex-col">
          {[...sessions].reverse().map((s) => (
            <li key={s.id} className="border-b hairline">
              <Link to={`/feedback/${s.id}`} className="flex items-center gap-md py-ms hover:bg-surface/50 -mx-sm px-sm rounded-(--radius-control) transition-colors">
                <span
                  className="tnum flex h-avatar w-avatar shrink-0 items-center justify-center rounded-full bg-surface text-xs font-semibold"
                  style={{ color: scoreColorVar(s.progress?.overallScore ?? s.scores.overall) }}
                >
                  <CountUp value={s.progress?.overallScore ?? s.scores.overall} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base text-ink">{historyTitle(s.promptTitle)}</span>
                  <span className="text-xs text-muted">
                    {s.kind === "daily" ? `${t("dayLabel", { n: s.day ?? 0 })} · ` : ""}
                    {friendlyDate(s.dateISO, lang, { today: t("dateToday"), yesterday: t("dateYesterday") })}
                    {s.progress && s.progress.xpPending === false && (
                      <span className="tnum text-faint"> · <CountUp value={s.progress.xpEarned} format={(n) => `+${n} XP`} /></span>
                    )}
                    {/* A take whose analysis never landed (killed app, lost
                        signal): it fetches coaching when opened, so say so. */}
                    {s.progress?.xpPending !== false && !s.report && (
                      <span className="text-warn"> · {t("notAnalysedYet")}</span>
                    )}
                  </span>
                </span>
                <Icon name="arrowRight" size={16} className="shrink-0 text-faint" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function StatTile({ id, label, value, grade }: { id: string; label: string; value: number; grade?: string }) {
  return (
    <div>
      <p className="lectern tnum flex items-baseline gap-sm text-xl font-semibold text-ink">
        <CountUp id={id} value={value} />
        {grade && <GradeLetter grade={grade} color={scoreColorVar(value)} className="text-base" />}
      </p>
      <p className="mt-xs text-xs text-muted">{label}</p>
    </div>
  );
}

function XpBar({ progress }: { progress: number }) {
  const reduced = useReducedMotion();
  return (
    <div className="h-dot overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
      <motion.div
        className="h-full rounded-full bg-patina"
        initial={reduced ? { width: `${progress * 100}%` } : { width: 0 }}
        animate={{ width: `${Math.max(progress * 100, 1)}%` }}
        transition={{ type: "spring", stiffness: 80, damping: 20 }}
      />
    </div>
  );
}

function ProgressSkeleton() {
  return (
    <div className="pt-md lg:pt-0">
      <div className="mt-sm skeleton h-3xl w-[224px]" />
      <div className="mt-md skeleton h-dot w-full" />
      <div className="mt-xl flex flex-col gap-md">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="skeleton h-avatar" />
        ))}
      </div>
    </div>
  );
}
