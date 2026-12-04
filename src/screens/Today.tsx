import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { quoted, useI18n } from "@/lib/i18n";
import { wordAtIndex } from "@/lib/daily";
import { tipsForToday } from "@/data/tips";
import { dailyPathState, dailyWordIndex, dailyScenarioId, rerollDailyScenario, db, checkedTipsFor, setTipChecked } from "@/lib/db";
import { SCENARIOS } from "@/data/scenarios";
import { DIFFICULTY_LABEL } from "@/data/categories";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { LoadError } from "@/components/LoadError";
import { SnapSection } from "@/components/SnapSection";
import { AnimatePresence, motion } from "motion/react";
import { useToday } from "@/lib/useToday";
import { InstallNudge } from "@/components/InstallNudge";
import type { Scenario, Session, WordEntry } from "@/lib/types";

export function Today() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  // wordIndex is the randomly drawn slot for today's calendar date, persisted
  // in IndexedDB — independent of `day`, so a progress reset can't rewind it.
  // `scenario` is today's random daily-challenge pick, resolved the same way.
  const [state, setState] = useState<{
    day: number;
    doneToday: boolean;
    wordIndex: number;
    scenario: Scenario;
  } | null>(null);
  const [todaySession, setTodaySession] = useState<Session | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Re-runs the load below when the calendar date rolls over while the app
  // stays open, instead of showing yesterday's word and challenge.
  const today = useToday();

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { day, doneToday } = await dailyPathState();
        const [wordIndex, scenarioId] = await Promise.all([dailyWordIndex(today), dailyScenarioId(day, today)]);
        const scenario = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];
        if (!alive) return;
        setState({ day, doneToday, wordIndex, scenario });
        if (doneToday) {
          const sessions = await db.sessions.where("day").equals(day).toArray();
          if (alive) setTodaySession(sessions[sessions.length - 1] ?? null);
        } else {
          setTodaySession(null);
        }
      } catch (err) {
        console.error("Today: failed to load", err);
        if (alive) setFailed(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [attempt, today]);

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
  if (!state) return <ScreenSkeleton />;

  const { scenario: challenge } = state;
  const word = wordAtIndex(state.wordIndex, lang);
  // m:ss, the same format the recording screen uses. Rounding to whole
  // minutes turned 90-140s into "2 min–2 min" on 34 scenarios.
  const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const mins = (s: number, withUnit = true) =>
    s < 60 ? `${s} ${t("seconds")}` : withUnit ? `${clock(s)} ${t("minutes")}` : clock(s);

  return (
    <div className="pt-2 lg:pt-0">
      {/* The streak now lives in the shared header (see HeaderStats), next to XP */}
      <InstallNudge />

      {/* Challenge */}
      <SnapSection>
        <h1 className="text-2xl font-semibold text-ink">{t("dayLabel", { n: state.day })}</h1>
        <p className="mt-1 text-sm text-muted">{t("todayChallenge")}</p>
        {state.doneToday ? (
          <div className="mt-3">
            <div className="box flex items-center gap-3 p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-patina/15 text-patina-light">
                <Icon name="check" size={22} />
              </span>
              <div>
                <p className="font-medium text-ink">{t("doneToday", { n: state.day })}</p>
                <p className="mt-0.5 text-sm text-muted">{t("doneTodaySub")}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-col gap-3">
              {todaySession?.id && (
                <Button variant="patina" onClick={() => navigate(`/feedback/${todaySession.id}`)}>
                  {t("reviewFeedback")}
                </Button>
              )}
              <Link to="/scenarios" className="text-center text-sm text-muted hover:text-ink underline underline-offset-4">
                {t("practiceScenario")}
              </Link>
            </div>
          </div>
        ) : (
          <ChallengeCard
            scenario={challenge}
            mins={mins}
            onBegin={() => navigate(`/session?kind=daily&day=${state.day}`)}
            onRerolled={(scenario) => setState((s) => (s ? { ...s, scenario } : s))}
          />
        )}
      </SnapSection>

      {/* Word of the day — definition hidden until tapped */}
      <SnapSection className="mt-10">
        <h2 className="label-caps">
          {t("wordOfDay")}
        </h2>
        <WordOfDay key={`${state.wordIndex}:${lang}`} word={word} />
      </SnapSection>

      {/* Daily communication tips — three rotate with the calendar */}
      <SnapSection className="mt-10 pb-4">
        <h2 className="label-caps">
          {t("dailyTipsTitle")}
        </h2>
        <div className="mt-3" data-testid="daily-tips">
          <DailyTips />
        </div>
      </SnapSection>
    </div>
  );
}

/**
 * Today's three insights, each with a tick box worth TIP_CHECK_XP. The tick is
 * a stored row (see setTipChecked), so XP can't be awarded twice for one tip
 * and unticking takes it back.
 */
function DailyTips() {
  const { t, lang } = useI18n();
  const today = useToday();
  const tips = tipsForToday();
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    checkedTipsFor(today)
      .then((idx) => alive && setChecked(new Set(idx)))
      .catch((err) => console.error("Today: failed to load ticked tips", err));
    return () => {
      alive = false;
    };
  }, [today]);

  async function toggle(i: number) {
    const next = !checked.has(i);
    setFailed(false);
    try {
      await setTipChecked(i, next, today);
      setChecked((prev) => {
        const s = new Set(prev);
        if (next) s.add(i);
        else s.delete(i);
        return s;
      });
    } catch (err) {
      console.error("Today: tip tick failed", err);
      setFailed(true);
    }
  }

  return (
    <>
      <p className="text-xs text-muted">{t("tipDoneXp")}</p>
      <ul className="mt-3 flex max-w-prose flex-col gap-5">
        {tips.map((tip, i) => {
          const done = checked.has(i);
          return (
            <li key={tip.title.en} className="flex items-start gap-3">
              <button
                type="button"
                role="checkbox"
                aria-checked={done}
                aria-label={t("tipCheckLabel", { title: tip.title[lang] })}
                onClick={() => toggle(i)}
                data-testid={`tip-check-${i}`}
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors ${
                  done ? "border-patina bg-patina/20 text-patina-light" : "border-line text-transparent hover:border-patina"
                }`}
              >
                <Icon name="check" size={16} />
              </button>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-accent-dim">
                  {tip.title[lang]}
                  <span className={`rounded-full border px-1.5 text-[11px] ${done ? "border-patina/50 text-patina-light" : "border-line text-muted"}`}>
                    {t("tipXpBadge")}
                  </span>
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink/85">{tip.body[lang]}</p>
              </div>
            </li>
          );
        })}
      </ul>
      {failed && (
        <p role="alert" className="mt-3 text-sm text-bad">
          {t("tipSaveFailed")}
        </p>
      )}
    </>
  );
}

function ChallengeCard({
  scenario,
  mins,
  onBegin,
  onRerolled,
}: {
  scenario: Scenario;
  mins: (s: number, withUnit?: boolean) => string;
  onBegin: () => void;
  onRerolled: (scenario: Scenario) => void;
}) {
  const { t, lang } = useI18n();
  const [busy, setBusy] = useState(false);

  const [rerollFailed, setRerollFailed] = useState(false);

  async function reroll() {
    if (busy) return;
    setBusy(true);
    setRerollFailed(false);
    try {
      const { day: accountDay } = await dailyPathState();
      const newScenarioId = await rerollDailyScenario(accountDay);
      const newScenario = SCENARIOS.find((s) => s.id === newScenarioId);
      if (newScenario) onRerolled(newScenario);
    } catch (err) {
      // Used to fail silently: the tap did nothing and said nothing.
      console.error("Today: reroll failed", err);
      setRerollFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="box box-raised mt-3 p-5">
        <h3 className="lectern text-2xl lg:text-3xl text-ink">{scenario.title[lang]}</h3>
        <p className="lectern mt-4 text-lg leading-relaxed text-ink/90">{scenario.prompt[lang]}</p>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted">
        <span className="flex items-center gap-1.5">
          <Icon name="clock" size={15} />
          {t("targetLength", {
            // "1:30–2:00 min", not "1:30 min–2:00 min"
            a: mins(scenario.targetSec[0], scenario.targetSec[0] < 60),
            b: mins(scenario.targetSec[1]),
          })}
        </span>
        <span className="rounded-full border border-line px-2 py-0.5 text-xs font-medium">
          {t(DIFFICULTY_LABEL[scenario.difficulty])}
        </span>
        <button
          type="button"
          onClick={reroll}
          disabled={busy}
          className="ml-auto flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-(--radius-pill) px-2 py-1 text-sm text-muted transition-colors hover:text-ink disabled:opacity-50"
        >
          <Icon name="refresh" size={15} className="text-gold/70" />
          {t("newChallenge")}
        </button>
      </div>
      {rerollFailed && (
        <p role="alert" className="mt-3 text-sm text-bad">
          {t("rerollFailed")}
        </p>
      )}
      <Button variant="patina" size="lg" className="mt-6 w-full" onClick={onBegin}>
        <Icon name="mic" size={20} />
        {t("beginSession")}
      </Button>
    </>
  );
}

/**
 * The daily word. Closed it is one line — the word, its pronunciation and a
 * hint — and tapping opens the definition and an example underneath. It used
 * to be a flip card, and because both faces share one grid cell the closed
 * face was as tall as the open one: a big, mostly empty box holding one word.
 * Purely informational — using the word during a recording still earns its
 * own bonus (see wordOfDayUsed / WORD_OF_DAY_BONUS), tracked separately.
 */
function WordOfDay({ word }: { word: WordEntry }) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const regionId = "word-of-day-detail";

  return (
    <div className="box box-raised mt-3">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={regionId}
        data-testid="word-of-day-toggle"
        className="flex w-full items-center gap-3 p-5 text-left"
      >
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-2.5">
          <span className="lectern text-2xl text-ink" style={{ overflowWrap: "break-word" }}>
            {word.word}
          </span>
          <span className="text-sm text-champagne">{word.pronunciation}</span>
        </span>
        <span className="ml-auto flex shrink-0 items-center gap-1 text-xs font-medium text-patina-light">
          {!open && t("wordRevealHint")}
          <Icon name="chevronDown" size={16} className={`transition-transform duration-150 ${open ? "rotate-180" : ""}`} />
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={regionId}
            key="detail"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="max-w-prose px-5 pb-5">
              <p className="text-sm italic text-muted">{word.pos}</p>
              <p className="mt-1 text-base text-ink/90" style={{ overflowWrap: "break-word" }}>
                {word.definition}
              </p>
              <p className="lectern mt-3 text-base text-muted" style={{ overflowWrap: "break-word" }}>
                {quoted(word.example, lang)}
              </p>
              <p className="mt-3 text-sm text-accent-dim">{t("wordOfDayHint")}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ScreenSkeleton() {
  return (
    <div className="animate-pulse pt-2">
      <div className="h-8 w-32 rounded bg-surface" />
      <div className="mt-8 h-40 rounded-(--radius-card) bg-surface" />
      <div className="mt-10 h-64 rounded-(--radius-card) bg-surface" />
    </div>
  );
}
