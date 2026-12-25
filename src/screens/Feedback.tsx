import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { quoted, useI18n } from "@/lib/i18n";
import { db, getSession, getProgressState, recomputeProgress, allSessions } from "@/lib/db";
import { requestReportOnce, deliveryCoaching, wordOfDayUsed, buildCoachHistory, scenarioContext, CoachUnavailableError, coachFailureKey, coachFailureCode } from "@/lib/feedback";
import { type AiReport, type CategoryId, type EightScores, type Session } from "@/lib/types";
import { computeEight, overallFromEight, unscorableMetrics, levelForXp, scoredRefs, trendVsRecent, xpBreakdown, SCORE_VERSION, type LevelState, type ScoredRef } from "@/lib/progression";
import { CONFIDENCE_LABEL_KEY } from "@/lib/metricMeta";
import { setHoldsNetworkWork } from "@/lib/appUpdate";
import { PACE_BAND, wpmSeries } from "@/lib/metrics";
import { Button, buttonClass } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { CountUp } from "@/components/CountUp";
import { Meter } from "@/components/Meter";
import { Sparkline } from "@/components/Sparkline";
import { ScoreRing } from "@/components/ScoreRing";
import { CoachListening } from "@/components/CoachListening";
import { SlowLoader } from "@/components/Spinner";
import { LoadError } from "@/components/LoadError";
import { ParticleBurst } from "@/components/kokonut/ParticleBurst";
import { MetricRadar, MetricRadarSkeleton } from "@/components/progress/MetricRadar";
import { notifyLocalChange } from "@/lib/changes";
import { usePlan } from "@/lib/plan";
import { pauseRateReading, pauseReading, pitchReading, placementReading, runReading, volumeReading } from "@/lib/vocalReading";

/** Pace meter domain: 60–220 wpm covers everything a human plausibly records. */
const PACE_DOMAIN: [number, number] = [60, 220];

type Phase = "loading" | "ready" | "offline" | "busy" | "missing" | "failed";

interface Earned {
  xp: number;
  levelUp: LevelState | null;
}

export function Feedback() {
  const { t, lang } = useI18n();
  const { pro } = usePlan();
  const { id } = useParams();
  const [params] = useSearchParams();
  const fresh = params.get("fresh") === "1";

  const [session, setSession] = useState<Session | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [earned, setEarned] = useState<Earned | null>(null);
  /** Why the last analysis failed, so the card can say the true thing. */
  const [coachError, setCoachError] = useState<string | null>(null);
  /** The server's own error word (e.g. "no_key"), shown with the raw code. */
  const [coachDetail, setCoachDetail] = useState<string | undefined>(undefined);
  /** The scored session immediately before this one — the radar's dashed ghost. */
  const [previous, setPrevious] = useState<EightScores | null>(null);
  /** Every other analysed session, for the trend under the grade. */
  const [others, setOthers] = useState<ScoredRef[]>([]);
  const inFlight = useRef(false);
  /**
   * A report that arrived but could not be stored (phone full). Retry writes
   * this one instead of paying for a second analysis of the same take.
   */
  const unsavedReport = useRef<{ id: number; report: AiReport } | null>(null);

  // The coach can take the better part of a minute. CoachListening announces
  // the start of that wait and nothing announced the end of it, so a
  // screen-reader user was left waiting on a spinner that had already stopped.
  const [doneMessage, setDoneMessage] = useState("");
  const prevPhase = useRef<Phase>("loading");
  useEffect(() => {
    const was = prevPhase.current;
    prevPhase.current = phase;
    if (was !== "loading" || phase === "loading" || phase === "missing") return;
    setDoneMessage(phase === "ready" ? t("analysisReady") : t("analysisFailed"));
    // `t` is re-created each render; the phase transition is the real input.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useEffect(() => {
    // Reset per id: without this, switching sessions would render the old
    // score, XP chip and radar under the new session's URL.
    let alive = true;
    setSession(null);
    setPrevious(null);
    setOthers([]);
    setEarned(null);
    setCoachError(null);
    setPhase("loading");
    inFlight.current = false;

    (async () => {
      try {
        const s = await getSession(Number(id));
        if (!alive) return;
        if (!s) {
          // Bad deep link or wiped store: without this the skeleton never resolves.
          setPhase("missing");
          return;
        }
        setSession(s);
        const everything = await allSessions();
        const earlier = everything
          .filter((o) => o.id !== s.id && o.startedAt < s.startedAt && o.progress?.scores)
          .sort((a, b) => a.startedAt - b.startedAt)
          .pop();
        if (!alive) return;
        setPrevious(earlier?.progress?.scores ?? null);
        setOthers(scoredRefs(everything.filter((o) => o.id !== s.id)));
        if (s.report) setPhase("ready");
        else await fetchReport(s, () => alive);
      } catch (err) {
        console.error("Feedback: failed to load session", err);
        if (alive) setPhase("failed");
      }
    })();

    return () => {
      // Stops an in-flight analysis from writing to a screen the user left —
      // and from racing a second request to the database.
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  /**
   * `isAlive` lets an analysis that outlived its screen finish quietly: the
   * report is still worth persisting (the user paid for it), but it must not
   * touch React state or race a newer request's write.
   */
  async function fetchReport(s: Session, isAlive: () => boolean = () => true) {
    if (inFlight.current) return;
    inFlight.current = true;
    setPhase("loading");
    // A pending app-update reload must not kill a paid request mid-flight.
    setHoldsNetworkWork(true);
    try {
      const everything = await allSessions();
      const history = buildCoachHistory(everything, s);
      const held = unsavedReport.current;
      const kept = held && held.id === s.id ? held.report : null;
      const report = kept ?? await requestReportOnce(s.id!, {
        lang: s.lang,
        promptTitle: s.promptTitle,
        promptText: s.promptText,
        transcript: s.transcript,
        durationSec: s.durationSec,
        wordOfDay: s.wordOfDay,
        scenario: scenarioContext(s.refId),
        history: history.length > 0 ? history : undefined,
        metrics: s.metrics,
      });

      const scores = computeEight(s.metrics, report);
      const overallScore = overallFromEight(scores, unscorableMetrics(s.metrics), {
        version: SCORE_VERSION,
        category: scenarioContext(s.refId)?.category as CategoryId | undefined,
      })!;
      const wodUsed =
        s.progress?.wordOfDayUsed ?? (s.wordOfDay ? wordOfDayUsed(s.transcript, s.wordOfDay) : false);
      // Bonuses are checked against the other analysed sessions, so a second
      // take on the same day finds the day's bonus already paid.
      const xp = xpBreakdown({
        overall: overallScore,
        wordOfDayUsed: wodUsed,
        session: s,
        others: scoredRefs(everything.filter((o) => o.id !== s.id)),
      });
      const xpEarned = xp.total;
      const wasPending = s.progress?.xpPending ?? true;

      const xpBefore = (await getProgressState()).cumulativeXp;
      const progress = {
        scores,
        overallScore,
        xpEarned,
        wordOfDayUsed: wodUsed,
        wpm: s.metrics.wpm,
        xpPending: false,
        scoreVersion: SCORE_VERSION,
        bonuses: { improvement: xp.improvement, daily: xp.daily },
      };
      // Keep the legacy `scores.overall` in step with the 8-metric score.
      // It was written once at save time from delivery signals only and never
      // updated, so Progress — which falls back to it — mixed two
      // incompatible scales: an unanalysed session could out-rank an analysed
      // one purely by having decent pace.
      const legacyScores = { ...s.scores, overall: overallScore };
      let after;
      try {
        // One transaction: the report and the XP total land together or not
        // at all. Separately, a kill in between left the header's XP stale.
        after = await db.transaction("rw", db.sessions, db.progress, db.tipChecks, async () => {
          await db.sessions.update(s.id!, { report, progress, scores: legacyScores });
          return recomputeProgress();
        });
        unsavedReport.current = null;
        notifyLocalChange();
      } catch (err) {
        unsavedReport.current = { id: s.id!, report };
        // A full phone, not a lost connection: saying "offline" sent people to
        // check their wifi, and every retry paid for another analysis.
        console.error("Feedback: could not store the report", err);
        if (isAlive()) {
          setCoachError("storage");
          setCoachDetail(undefined);
          setPhase("offline");
        }
        return;
      }

      // The report is saved either way; the screen is only updated if it is
      // still the one the user is looking at.
      if (!isAlive()) return;

      // The XP flourish celebrates a gain, so it only fires on a fresh
      // analysis — not when browsing an old session out of history.
      if (wasPending && fresh) {
        const levelNow = levelForXp(after.cumulativeXp);
        setEarned({
          xp: xpEarned,
          levelUp: levelNow.level > levelForXp(xpBefore).level ? levelNow : null,
        });
      }
      setSession({ ...s, report, progress, scores: legacyScores });
      setPhase("ready");
    } catch (err) {
      if (!(err instanceof CoachUnavailableError)) console.error(err);
      if (!isAlive()) return;
      // A rate-limited user is not offline, and retrying immediately is the one
      // thing that cannot help — say so instead of sending them to check wifi.
      const reason = err instanceof CoachUnavailableError ? err.message : "network";
      setCoachError(reason);
      setCoachDetail(err instanceof CoachUnavailableError ? err.detail : undefined);
      setPhase(reason === "429" ? "busy" : "offline");
    } finally {
      inFlight.current = false;
      setHoldsNetworkWork(false);
    }
  }

  // Leaving the app mid-analysis (iOS suspends it within seconds) or a Wi-Fi
  // to cellular hand-over kills the request, and the screen said "offline" to
  // someone who wasn't. Try once more by itself when the app is back in front
  // or the connection returns; after that the Retry button is the user's.
  const autoRetried = useRef(false);
  useEffect(() => {
    autoRetried.current = false;
  }, [id]);
  useEffect(() => {
    if (phase !== "offline" || !session || autoRetried.current) return;
    if (coachError !== "network" && coachError !== "timeout") return;
    const retry = () => {
      if (document.visibilityState !== "visible" || autoRetried.current) return;
      autoRetried.current = true;
      void fetchReport(session);
    };
    document.addEventListener("visibilitychange", retry);
    window.addEventListener("online", retry);
    return () => {
      document.removeEventListener("visibilitychange", retry);
      window.removeEventListener("online", retry);
    };
    // fetchReport is re-created each render; these are the real inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, coachError, session]);

  if (phase === "failed") {
    return (
      <LoadError
        onRetry={() => {
          setPhase("loading");
          setSession(null);
          // Re-mounting the effect by touching the key it depends on isn't
          // available here, so a reload is the honest retry for a store that
          // would not open at all.
          window.location.reload();
        }}
      />
    );
  }

  if (phase === "missing") {
    return (
      <div className="pt-md lg:pt-0">
        <div className="box mt-xl flex flex-col items-center gap-md p-lg text-center">
          <Icon name="info" size={24} className="text-bad" />
          <p className="text-sm text-muted" style={{ overflowWrap: "break-word" }}>
            {t("sessionMissing")}
          </p>
          <Link to="/" className="inline-flex min-h-tap items-center text-sm text-accent underline underline-offset-4">
            {t("backToToday")}
          </Link>
        </div>
      </div>
    );
  }

  if (!session) return <FeedbackSkeleton />;

  const { metrics: m, report } = session;
  const eight: EightScores = session.progress?.xpPending === false && session.progress
    ? session.progress.scores
    : computeEight(m, report ?? null);
  const overall = session.progress?.overallScore ?? overallFromEight(eight, unscorableMetrics(m));
  // A take with no measurable voice (typed, or a microphone the browser could
  // not analyse) has no vocal variety; leave the axis off instead of drawing a
  // gap that reads as a missing score.
  const radarScores: EightScores = { ...eight };
  if (unscorableMetrics(m).includes("vocalVariety")) delete (radarScores as Partial<EightScores>).vocalVariety;
  const offline = phase === "offline" && !report;
  const busy = phase === "busy" && !report;
  /** Either failure leaves the report unfetched, so the radar degrades the same way. */
  const unanalysed = offline || busy;
  const delivery = deliveryCoaching(m, session.lang);
  // The letter flips at every ten-point edge, and the AI-judged part of the
  // score moves a few points between analyses, so the grade is shown with
  // where it sits against recent form. Only same-version sessions compare.
  const trend =
    overall !== null && session.progress?.scoreVersion === SCORE_VERSION && session.progress.xpPending === false
      ? trendVsRecent(overall, others, session)
      : null;
  const bonuses = session.progress?.bonuses;

  /**
   * The coach line per metric, shown under the selected radar axis. Offline we
   * only have the two deterministic ones.
   */
  const oneLiners = report?.oneLiners ?? {
    pace: delivery.pace.improve,
    fluency: delivery.fluency.improve,
  };

  const band = PACE_BAND[session.lang];
  const series = wpmSeries(session.segments, m.durationSec);
  const wpmValues = series.length >= 2 ? series : (report?.wpmOverTime ?? []).map((v) => Math.round(v));
  const cleanSec = m.cleanSpeechSec ?? report?.cleanSpeechSeconds ?? 0;
  const paceFrac = (wpm: number) => (wpm - PACE_DOMAIN[0]) / (PACE_DOMAIN[1] - PACE_DOMAIN[0]);

  // The report is deliberately short: one win, two fixes. Older sessions were
  // stored with more, so they are trimmed here too rather than left long.
  const win = report?.whatWorked?.[0];
  const fixes = report?.improvements?.slice(0, 2) ?? [];

  return (
    <div className="pt-md lg:pt-0">
      <span role="status" aria-live="polite" className="sr-only">
        {doneMessage}
      </span>
      <section className="snap-section">
        <p className="text-sm text-muted">{session.promptTitle}</p>

        {/* ——— Hero: the score in its ring, then the XP moment ——— */}
        <div className="mt-md flex flex-col items-center text-center">
          {phase === "loading" ? (
            <CoachListening />
          ) : (
            <>
              {overall !== null ? (
                <ScoreRing value={overall} active={fresh || earned !== null} />
              ) : (
                <span className="lectern text-[4rem] leading-none font-semibold text-ink">—</span>
              )}

              {overall !== null && (
                <div className="mt-md max-w-prose">
                  {trend && (
                    <p
                      className={`tnum text-sm font-medium ${trend.delta > 0 ? "text-verdigris" : trend.delta < 0 ? "text-bole" : "text-muted"}`}
                    >
                      {trend.delta === 0
                        ? t("gradeTrendFlat", { k: trend.count })
                        : t(trend.delta > 0 ? "gradeTrendUp" : "gradeTrendDown", { n: Math.abs(trend.delta), k: trend.count })}
                    </p>
                  )}
                  <p className="mt-xs text-xs text-muted">{t("gradeVariesNote")}</p>
                </div>
              )}

              {/* XP chips */}
              <div className="mt-md flex flex-wrap items-center justify-center gap-sm">
                {session.progress?.xpPending === false && session.progress.xpEarned > 0 && (
                  <ParticleBurst key={earned ? "burst" : "static"} count={earned ? 14 : 0}>
                    <span className="tnum rounded-full bg-accent/12 px-ms py-xs text-sm font-semibold text-accent">
                      {earned ? <CountUp value={earned.xp} prefix="+" suffix=" XP" delay={0.4} /> : `+${session.progress.xpEarned} XP`}
                    </span>
                  </ParticleBurst>
                )}
                {session.progress?.wordOfDayUsed && session.progress.xpPending === false && (
                  <span className="rounded-full border border-line px-ms py-xs text-xs text-accent-dim">
                    {t("wordBonusChip")}
                  </span>
                )}
                {(bonuses?.daily ?? 0) > 0 && (
                  <span className="rounded-full border border-line px-ms py-xs text-xs text-accent-dim">
                    {t("dailyBonusChip", { n: bonuses!.daily! })}
                  </span>
                )}
                {(bonuses?.improvement ?? 0) > 0 && (
                  <span className="rounded-full border border-line px-ms py-xs text-xs text-accent-dim">
                    {t("improvementBonusChip", { n: bonuses!.improvement! })}
                  </span>
                )}
                {(unanalysed || session.progress?.xpPending !== false) && (
                  <span className="rounded-full border border-line px-ms py-xs text-xs text-muted">
                    {t("xpPendingChip")}
                  </span>
                )}
              </div>

              {earned?.levelUp && <LevelUpFlourish state={earned.levelUp} lang={lang} title={t("levelUpTitle")} />}
            </>
          )}

          {/* Delivery stats — pace, length and the filler count, always visible */}
          <div className="tnum mt-md flex flex-wrap justify-center gap-x-md gap-y-xs text-sm text-muted">
            {/* A typed transcript has no speaking tempo; showing typing speed
                as "wpm" would be a made-up number. */}
            {!m.typed && (
              <span>
                <b className="font-semibold text-ink">{m.wpm}</b> {t("wpmUnit")}
              </span>
            )}
            <span>
              <b className="font-semibold text-ink">{m.wordCount}</b> {t("wordsUnit")}
            </span>
            <span>
              <b className="font-semibold text-ink">
                {Math.floor(m.durationSec / 60)}:{String(m.durationSec % 60).padStart(2, "0")}
              </b>
            </span>
            <span>
              <b className="font-semibold text-ink">{m.fillers.total}</b> {t("fillersDetected")}
            </span>
          </div>
        </div>
      </section>

      {/* Rate-limited: saved, but retrying now is the one thing that can't help. */}
      {busy && (
        <div className="box mt-xl flex flex-col gap-sm p-md">
          <div className="flex items-center gap-sm">
            <Icon name="clock" size={20} className="shrink-0 text-warn" />
            <p className="text-base font-medium text-ink">{t("coachBusyTitle")}</p>
          </div>
          <p className="text-sm text-muted" style={{ overflowWrap: "break-word" }}>
            {t("coachBusyBody")}
          </p>
        </div>
      )}

      {/* Failed / timed-out analysis — the 45s ceiling lives in lib/feedback.ts */}
      {offline && (
        <div className="box mt-xl flex flex-col gap-sm p-md">
          <div className="flex items-center gap-sm">
            <Icon name="clock" size={20} className="shrink-0 text-bad" />
            <p className="text-base font-medium text-ink">
              {coachError === "timeout" ? t("coachTimeout") : t("coachOfflineTitle")}
            </p>
          </div>
          <p className="text-sm text-muted" style={{ overflowWrap: "break-word" }}>
            {coachError === "timeout"
              ? t("coachTimeoutBody")
              : coachError === "storage"
                ? t("coachStorageFull")
                : t("coachFailed")}{" "}
            {t("xpPendingNote")}
          </p>
          {coachError && coachError !== "timeout" && coachError !== "storage" && (
            <p className="text-sm text-muted" style={{ overflowWrap: "break-word" }}>
              {t(coachFailureKey(coachError, coachDetail))}{" "}
              <span className="whitespace-nowrap opacity-70">
                ({t("coachCodeLabel")}: {coachFailureCode(coachError, coachDetail)})
              </span>
            </p>
          )}
          <Button variant="gold" onClick={() => fetchReport(session)}>
            <Icon name="refresh" size={16} />
            {t("retryCoach")}
          </Button>
        </div>
      )}

      {/* ——— The eight metrics, as one shape ——— */}
      <section className="snap-section mt-xl">
        <h2 className="label-caps">{t("radarTitleFeedback")}</h2>
        {phase === "loading" ? (
          <div className="mt-md"><MetricRadarSkeleton /></div>
        ) : (
          <div className="mt-md">
            <MetricRadar
              primary={radarScores}
              overlay={previous}
              primaryLabel={t("radarLegendCurrent")}
              overlayLabel={t("radarLegendPrev")}
              deltaLabel={t("metricDeltaVs")}
              oneLiners={oneLiners}
            />
          </div>
        )}
        {unanalysed && <p className="mt-sm text-sm text-muted">{t("reconnectNote")}</p>}
      </section>

      {report && phase === "ready" && (
        <>
          {/* Did last session's top fix show up this time? */}
          {report.progressNote?.trim() && (
            <section className="snap-section mt-md box p-md">
              <h2 className="label-caps">{t("sinceLastTime")}</h2>
              <p className="mt-sm text-sm leading-24 text-muted">{report.progressNote}</p>
            </section>
          )}

          {/* One thing that worked */}
          {win && (
            <section className="snap-section mt-md box p-md">
              <h2 className="label-caps">{t("whatWorked")}</h2>
              <div className="mt-sm flex items-start gap-sm">
                <span className="mt-xs flex h-lg w-lg shrink-0 items-center justify-center rounded-full bg-patina/15 text-patina-light">
                  <Icon name="check" size={12} />
                </span>
                <span>
                  <span className="text-base font-medium text-ink">{win.point}</span>
                  <span className="mt-xs block text-sm leading-24 text-muted">{win.detail}</span>
                </span>
              </div>
            </section>
          )}

          {/* Two things to work on */}
          {fixes.length > 0 && (
            <section className="snap-section mt-md box p-md">
              <h2 className="label-caps">{t("improveTitle")}</h2>
              <ol className="mt-sm flex flex-col gap-sm">
                {fixes.map((item, i) => (
                  <li key={item.issue} className="flex items-start gap-sm">
                    <span className="tnum shrink-0 text-base font-semibold text-accent-dim">{i + 1}.</span>
                    {/* The problem, then the fix on its own line. Run together
                        they read as one broken sentence: "Fillers at the
                        start Take a breath…" */}
                    <span className="min-w-0 text-sm leading-24">
                      <span className="block font-medium text-ink">{item.issue}</span>
                      <span className="mt-xs block text-muted">{item.action}</span>
                    </span>
                  </li>
                ))}
              </ol>
              {/* The practice step for fix 1: one exercise, sixty seconds. */}
              {report.drill?.trim() && (
                <div className="mt-lg">
                  <h3 className="label-caps">{t("drillTitle")}</h3>
                  <p className="mt-sm text-sm leading-relaxed text-ink">{report.drill}</p>
                </div>
              )}
            </section>
          )}
        </>
      )}

      {/* ——— Everything else, folded away ——— */}
      {!pro ? (
        <Link
          to="/pro"
          className="snap-section mt-md box flex min-h-tap items-center justify-between gap-sm px-md py-sm text-sm font-medium text-muted hover:text-ink"
          data-testid="more-detail-locked"
        >
          {t("moreDetail")}
          <Icon name="lock" size={16} className="shrink-0" />
        </Link>
      ) : (
      <details className="disclosure snap-section mt-md box px-md py-sm" data-testid="more-detail">
        <summary className="flex min-h-tap cursor-pointer items-center justify-between gap-sm text-sm font-medium text-muted hover:text-ink">
          {t("moreDetail")}
          <Icon name="chevronDown" size={16} className="disclosure-chevron shrink-0" />
        </summary>

        {report && phase === "ready" && (
          <>
            {report.tighten.quote && (
              <div className="mt-md border-t hairline pt-md">
                <h3 className="label-caps">{t("sayItBetter")}</h3>
                <p className="mt-sm text-sm text-muted">
                  {t("yourVersion")}: <span className="quoted-phrase text-ink/70">{quoted(report.tighten.quote, lang)}</span>
                </p>
                <p className="mt-sm text-sm text-muted">
                  {t("betterVersion")}: <span className="quoted-phrase text-accent">{quoted(report.tighten.rewrite, lang)}</span>
                </p>
              </div>
            )}

            <div className="mt-md border-t hairline pt-md">
              <h3 className="label-caps">{t("vocalDeliveryTitle")}</h3>
              {wpmValues.length >= 2 && (
                <div className="mt-md">
                  <Sparkline
                    values={wpmValues}
                    band={band}
                    bandLabel={t("easyBandLabel")}
                    unit={t("wpmUnit")}
                    ariaLabel={`${t("vocalDeliveryTitle")}: ${m.wpm} ${t("wpmUnit")}`}
                  />
                </div>
              )}
              <div className="mt-md flex flex-col gap-sm">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-muted">{t("articulationLabel")}</span>
                  <span className="lectern tnum text-lg text-ink">
                    {report.articulation}
                    <span className="text-sm text-faint">/100</span>
                  </span>
                </div>
              </div>
            </div>

            {(!m.typed || cleanSec > 0) && (
              <div className="mt-md border-t hairline pt-md" data-testid="melody-section">
                <h3 className="label-caps">{t("melodyTitle")}</h3>
                <dl className="mt-md flex flex-col gap-md">
                  {m.vocal && (
                    <VocalRow
                      label={t("melodyPitchLabel")}
                      value={t("melodyPitchValue", { n: oneDecimal(m.vocal.pitchSdSt, lang) })}
                      meaning={t(PITCH_KEY[pitchReading(m.vocal.pitchSdSt)])}
                    />
                  )}
                  {m.vocal && (
                    <VocalRow
                      label={t("melodyVolumeLabel")}
                      value={t("melodyVolumeValue", { n: oneDecimal(m.vocal.volumeSdDb, lang) })}
                      meaning={t(VOLUME_KEY[volumeReading(m.vocal.volumeSdDb)])}
                    />
                  )}
                  {m.vocal && (
                    <VocalRow
                      label={t("melodyPausesLabel")}
                      value={t("melodyPausesValue", {
                        n: m.vocal.pauses.count,
                        s: oneDecimal((m.vocal.pauses.medianMs ?? 0) / 1000, lang),
                      })}
                      meaning={t(PAUSE_KEY[pauseReading(m.vocal.pauses)], { k: m.vocal.pauses.over2s })}
                    />
                  )}
                  {m.vocal && m.vocal.pauses.count > 0 && (
                    <VocalRow
                      label={t("melodyRateLabel")}
                      value={t("melodyRateValue", { n: Math.round(m.vocal.pauses.perMin) })}
                      meaning={t(RATE_KEY[pauseRateReading(m.vocal.pauses.perMin)])}
                    />
                  )}
                  {m.vocal && m.vocal.pauses.atBoundaryShare !== null && (
                    <VocalRow
                      label={t("melodyPlacementLabel")}
                      value={t("melodyPlacementValue", { n: Math.round(m.vocal.pauses.atBoundaryShare * 100) })}
                      meaning={t(PLACEMENT_KEY[placementReading(m.vocal.pauses.atBoundaryShare)])}
                    />
                  )}
                  {cleanSec > 0 && (
                    <VocalRow
                      label={t("melodyRunLabel")}
                      value={t("melodyRunValue", { n: cleanSec })}
                      meaning={t(RUN_KEY[runReading(cleanSec)])}
                    />
                  )}
                </dl>
                {!m.typed && !m.vocal && <p className="mt-md text-sm leading-24 text-muted">{t("melodyUnmeasured")}</p>}
              </div>
            )}

            {eight.confidence !== null && (
              <div className="mt-md border-t hairline pt-md">
                <div className="flex items-baseline justify-between">
                  <h3 className="label-caps">{t("confidenceTitle")}</h3>
                  <span className="text-sm font-medium text-accent-dim">
                    {t(CONFIDENCE_LABEL_KEY[report.confidenceLabel] ?? "confLabelSteady")}
                  </span>
                </div>
                <div className="mt-md">
                  <Meter
                    value={eight.confidence / 100}
                    leftLabel={t("meterTentative")}
                    rightLabel={t("meterCommanding")}
                    ariaLabel={`${t("confidenceTitle")}: ${eight.confidence}/100`}
                  />
                </div>
                {report.confidenceNote && <p className="mt-sm text-sm text-muted">{report.confidenceNote}</p>}
              </div>
            )}

            {!m.typed && (
              <div className="mt-md border-t hairline pt-md">
                <div className="flex items-baseline justify-between">
                  <h3 className="label-caps">{t("paceSectionTitle")}</h3>
                  <span className="tnum text-sm font-medium text-ink">
                    {m.wpm} {t("wpmUnit")}
                  </span>
                </div>
                <div className="mt-md">
                  <Meter
                    value={paceFrac(m.wpm)}
                    band={[paceFrac(band[0]), paceFrac(band[1])]}
                    leftLabel={t("meterSlow")}
                    rightLabel={t("meterFast")}
                    ariaLabel={`${t("paceSectionTitle")}: ${m.wpm} ${t("wpmUnit")}`}
                  />
                </div>
                {report.oneLiners.pace && <p className="mt-sm text-sm text-muted">{report.oneLiners.pace}</p>}
              </div>
            )}

            {(report.stylisticDevices?.length ?? 0) > 0 && (
              <div className="mt-md border-t hairline pt-md">
                <h3 className="label-caps">{t("stylisticTitle")}</h3>
                <ul className="mt-sm flex flex-col gap-sm">
                  {report.stylisticDevices!.slice(0, 2).map((d) => (
                    <li key={d.device} className="flex items-baseline gap-sm">
                      <span className="shrink-0 text-base font-medium text-ink">{d.device}</span>
                      <span className="text-sm leading-24 text-muted">{d.note}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}

        <div className="mt-md border-t hairline pb-ms pt-md">
          <h3 className="label-caps">{t("transcriptTitle")}</h3>
          <p className="lectern mt-sm text-base leading-28 text-ink/80">{session.transcript}</p>
        </div>
      </details>
      )}

      <div className="mt-xl flex flex-col gap-sm pb-lg">
        <Link to="/progress" className={`w-full ${buttonClass("patina")}`}>
          {t("viewStats")}
          <Icon name="arrowRight" size={16} />
        </Link>
        <Link to="/" className={`w-full ${buttonClass("ghost")}`}>
          {t("backToToday")}
        </Link>
        {session.kind === "scenario" && (
          <Link to="/scenarios" className="inline-flex min-h-tap items-center justify-center text-center text-sm text-muted hover:text-ink underline underline-offset-4">
            {t("anotherScenario")}
          </Link>
        )}
      </div>
    </div>
  );
}

/** 2.4 in English, 2,4 in German. */
function oneDecimal(n: number, lang: "en" | "de"): string {
  return n.toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function LevelUpFlourish({ state, lang, title }: { state: LevelState; lang: "en" | "de"; title: string }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className="mt-md flex items-center gap-sm box px-md py-ms"
      initial={reduced ? false : { opacity: 0, scale: 0.9, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 180, damping: 16, delay: 0.9 }}
    >
      <Icon name="sparkle" size={20} className="text-accent" />
      <span className="text-sm text-muted">{title}</span>
      <span className="lectern text-lg text-accent">
        {state.level} — {state.rank.name[lang]}
      </span>
    </motion.div>
  );
}

const PITCH_KEY = { flat: "pitchFlat", calm: "pitchCalm", lively: "pitchLively", wild: "pitchWild" } as const;
const PAUSE_KEY = {
  none: "pausesNone",
  short: "pausesShort",
  long: "pausesLong",
  someLong: "pausesSomeLong",
  good: "pausesGood",
} as const;
const VOLUME_KEY = { flat: "volumeFlat", good: "volumeGood", wide: "volumeWide" } as const;
const RATE_KEY = { few: "rateFew", good: "rateGood", many: "rateMany" } as const;
const PLACEMENT_KEY = { off: "placementOff", mixed: "placementMixed", good: "placementGood" } as const;
const RUN_KEY = { choppy: "runChoppy", steady: "runSteady", long: "runLong" } as const;

/** One measured number with a plain sentence on what it means for the speaker. */
function VocalRow({ label, value, meaning }: { label: string; value: string; meaning: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-sm">
        <dt className="text-sm text-muted">{label}</dt>
        <dd className="tnum text-base text-ink">{value}</dd>
      </div>
      <p className="mt-xs text-sm leading-24 text-muted">{meaning}</p>
    </div>
  );
}

function FeedbackSkeleton() {
  const { t } = useI18n();
  return (
    <div className="pt-md lg:pt-0">
      <div className="skeleton h-md w-[160px]" />
      <div className="mx-auto mt-xl flex flex-col items-center gap-md">
        <div className="skeleton h-[208px] w-[208px] rounded-full" />
        <div className="skeleton h-lg w-[224px]" />
      </div>
      <div className="mt-xl"><MetricRadarSkeleton /></div>
      <SlowLoader label={t("authChecking")} className="mt-xl" />
    </div>
  );
}
