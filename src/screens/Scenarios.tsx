import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import { useTabReset } from "@/lib/useTabReset";
import { allSessions } from "@/lib/db";
import { SCENARIOS } from "@/data/scenarios";
import { CATEGORIES, DIFFICULTY_LABEL } from "@/data/categories";
import { SKILLS, METRIC_TO_DIMENSIONS } from "@/data/skills";
import { METRIC_META } from "@/lib/metricMeta";
import { Icon } from "@/components/Icon";
import { Button } from "@/components/Button";
import { CardDeck } from "@/components/CardDeck";
import { FilterPill } from "@/components/FilterPill";
import { LoadError } from "@/components/LoadError";
import { ProOnly } from "@/components/Paywall";
import { METRIC_KEYS, scoreOf, type CategoryId, type MetricKey, type Scenario, type Session } from "@/lib/types";

/** Rounded-up rehearsal length in minutes from the scenario's target range. */
function estMinutes(s: Scenario): number {
  return Math.max(1, Math.round(s.targetSec[1] / 60));
}

function ScenariosScreen() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<CategoryId | null>(null);
  const [view, setView] = useState<"deck" | "list">("deck");
  const [query, setQuery] = useState("");
  /** null while IndexedDB is still answering — drives the skeleton state. */
  const [sessions, setSessions] = useState<Session[] | null>(null);

  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Second tap on the active tab: back to a clean deck.
  useTabReset("/scenarios", () => {
    setQuery("");
    setFilter(null);
    setView("deck");
  });

  useEffect(() => {
    let alive = true;
    allSessions()
      .then((s) => alive && setSessions(s))
      .catch((err) => {
        console.error("Scenarios: failed to load sessions", err);
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [attempt]);

  /** Best overall score per practiced scenario — the card's mastery %. */
  const masteryById = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sessions ?? []) {
      if (s.kind !== "scenario") continue;
      map.set(s.refId, Math.max(map.get(s.refId) ?? 0, s.progress?.overallScore ?? s.scores.overall));
    }
    return map;
  }, [sessions]);

  /**
   * "Recommended next": the weakest dimension of the latest feedback report
   * picks the categories that train it; prefer the easiest unpracticed
   * scenario among them. Without history, fall back to the easiest
   * unpracticed scenario overall.
   */
  const recommended = useMemo(() => {
    if (!sessions) return null;
    // Only a fully analysed session has all eight metrics; an offline one has
    // just pace and fluency, so its "weakest" would be misleading.
    const latest = [...sessions]
      .filter((s) => s.progress?.xpPending === false && s.progress.scores)
      .sort((a, b) => b.startedAt - a.startedAt)[0];

    let weakest: MetricKey | null = null;
    if (latest?.progress) {
      let min = Infinity;
      for (const key of METRIC_KEYS) {
        const v = scoreOf(latest.progress.scores, key);
        if (v !== null && v < min) {
          min = v;
          weakest = key;
        }
      }
    }
    const dimensions = weakest ? METRIC_TO_DIMENSIONS[weakest] : [];
    const cats = dimensions.length
      ? (Object.keys(SKILLS) as CategoryId[]).filter((c) =>
          SKILLS[c].dimensions.some((d) => dimensions.includes(d)),
        )
      : [];
    const pool = cats.length ? SCENARIOS.filter((s) => cats.includes(s.category)) : SCENARIOS;
    const byEase = (a: Scenario, b: Scenario) => a.difficulty - b.difficulty;
    const scenario =
      pool.filter((s) => !masteryById.has(s.id)).sort(byEase)[0] ?? [...pool].sort(byEase)[0];
    return scenario ? { scenario, weakest } : null;
  }, [sessions, masteryById]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SCENARIOS.filter(
      (s) =>
        (!filter || s.category === filter) &&
        (!q || s.title[lang].toLowerCase().includes(q) || s.prompt[lang].toLowerCase().includes(q)),
    );
  }, [filter, query, lang]);

  /** List view groups by category only in the unfiltered, unsearched state. */
  const groups = useMemo(() => {
    if (filter || query.trim()) return null;
    return CATEGORIES.map((c) => ({ cat: c, items: list.filter((s) => s.category === c.id) })).filter(
      (g) => g.items.length > 0,
    );
  }, [filter, query, list]);

  function surprise() {
    const pick = list[Math.floor(Math.random() * list.length)];
    if (pick) navigate(`/session?kind=scenario&id=${pick.id}`);
  }

  const start = (s: Scenario) => navigate(`/session?kind=scenario&id=${s.id}`);
  const catOf = (s: Scenario) => CATEGORIES.find((c) => c.id === s.category)!;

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
  if (sessions === null) return <ScenariosSkeleton title={t("libraryTitle")} />;

  return (
    <div className="pt-md lg:pt-0">
      <div className="flex items-start justify-between gap-md">
        <div>
          <h1 className="text-2xl font-semibold text-ink">{t("libraryTitle")}</h1>
          <p className="mt-xs text-sm text-muted">{t("librarySub", { n: SCENARIOS.length })}</p>
        </div>
        {/* Two toggle buttons, described as exactly that. role="tablist" would
            promise arrow-key navigation between roving-tabindex tabs and a
            labelled tabpanel; this is a layout switch, and aria-pressed says
            so without lying to the screen reader about the keyboard contract. */}
        <div
          className="flex shrink-0 rounded-full border border-gold/60 bg-card p-xs"
          role="group"
          aria-label={t("viewToggle")}
        >
          {(["deck", "list"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={`relative after:absolute after:inset-x-0 after:-inset-y-sm after:content-[''] min-w-tap rounded-full px-ms py-sm text-xs font-medium transition-colors duration-150 ${
                view === v ? "bg-gold/20 text-vellum" : "text-champagne hover:text-vellum"
              }`}
            >
              {v === "deck" ? t("viewDeck") : t("viewList")}
            </button>
          ))}
        </div>
      </div>

      {/* Recommended next / first-run empty state */}
      {recommended &&
        (masteryById.size === 0 ? (
          // First run: one line pointing at a beginner scenario, not a whole
          // card stacked above the search, filters and the deck.
          <button
            type="button"
            onClick={() => start(recommended.scenario)}
            className="group mt-md flex min-h-tap w-full items-center gap-sm text-left text-sm text-muted transition-colors hover:text-ink"
          >
            <span className="min-w-0">
              {t("emptyLibraryLead")}{" "}
              <span className="font-medium text-patina-light underline-offset-4 group-hover:underline">
                {recommended.scenario.title[lang]}
              </span>
            </span>
            <Icon name="arrowRight" size={16} className="shrink-0 text-patina-light" />
          </button>
        ) : (
          <section
            className="mt-md box p-md"
            data-testid="recommended-next"
          >
            <h2 className="label-caps">{t("recommendedNext")}</h2>
            <h3 className="lectern mt-sm text-xl text-ink">{recommended.scenario.title[lang]}</h3>
            {recommended.weakest && (
              <p className="mt-sm text-sm leading-24 text-muted">
                {t("recommendedReason", { dim: t(METRIC_META[recommended.weakest].nameKey) })}
              </p>
            )}
            <div className="mt-sm flex flex-wrap items-center gap-x-md gap-y-xs text-xs text-muted">
              <span>{SKILLS[recommended.scenario.category].trains[lang]}</span>
              <span className="flex items-center gap-xs">
                <Icon name="clock" size={12} />
                {t("timeApprox", { n: estMinutes(recommended.scenario) })}
              </span>
              <span>{t(DIFFICULTY_LABEL[recommended.scenario.difficulty])}</span>
            </div>
            <Button variant="patina" className="mt-md w-full sm:w-auto" onClick={() => start(recommended.scenario)}>
              <Icon name="mic" size={20} />
              {t("startExercise")}
            </Button>
          </section>
        ))}

      {/* Search + skill filter */}
      <div className="mt-md flex gap-sm">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("searchScenarios")}
          aria-label={t("searchScenarios")}
          className="box-control h-tap min-w-0 flex-1 px-md text-base"
        />
        {/* Same height as the search box, on its row — it used to be a
            full-width box of its own between the filters and the scenarios. */}
        <button
          type="button"
          onClick={surprise}
          aria-label={t("surpriseMe")}
          title={t("surpriseMe")}
          className="box-control flex h-tap w-tap shrink-0 items-center justify-center gap-sm text-sm font-medium text-ink transition-colors hover:bg-card/70 sm:w-auto sm:px-md"
        >
          <Icon name="dice" size={20} className="text-gold/70" />
          {/* On a phone the dice alone: the label squeezed the search box
              until its German placeholder was cut off mid-word. */}
          <span className="hidden sm:inline">{t("surpriseMe")}</span>
        </button>
      </div>
      <div className="scroll-fade-x mt-sm flex gap-sm overflow-x-auto pb-sm -mx-md px-md lg:mx-0 lg:px-0 lg:flex-wrap">
        <FilterPill active={filter === null} onClick={() => setFilter(null)}>
          {t("allCategories")}
        </FilterPill>
        {CATEGORIES.map((c) => (
          <FilterPill key={c.id} active={filter === c.id} onClick={() => setFilter(filter === c.id ? null : c.id)}>
            <Icon name={c.icon} size={16} />
            {c.label[lang]}
          </FilterPill>
        ))}
      </div>

      {list.length === 0 ? (
        <p className="mt-xl text-center text-sm text-muted">{t("noResults")}</p>
      ) : view === "deck" ? (
        <div className="mt-md lg:mx-auto lg:max-w-(--container-md)" data-testid="scenario-deck">
          <CardDeck
            key={`${filter ?? "all"}:${query}`}
            items={list}
            keyOf={(s) => s.id}
            renderCard={(s) => {
              const cat = catOf(s);
              const skill = SKILLS[s.category];
              const mastery = masteryById.get(s.id);
              return (
                <div className="flex h-full flex-col">
                  <div className="flex items-center gap-sm text-xs text-muted">
                    <Icon name={cat.icon} size={16} />
                    {cat.label[lang]}
                    <span className="ml-auto rounded-full border border-line px-sm py-xs font-medium">
                      {t(DIFFICULTY_LABEL[s.difficulty])}
                    </span>
                  </div>
                  <h3 className="lectern mt-md text-2xl text-ink">{s.title[lang]}</h3>
                  <p className="lectern mt-sm text-base leading-28 text-ink/85 line-clamp-3">{s.prompt[lang]}</p>
                  <p className="mt-sm text-sm font-medium text-ink">{skill.trains[lang]}</p>
                  <p className="mt-xs text-sm leading-24 text-muted line-clamp-2">{skill.why[lang]}</p>
                  <div className="mt-auto pt-ms">
                    <div className="flex items-center justify-between text-xs text-muted">
                      <span className="flex items-center gap-sm">
                        <Icon name="clock" size={12} />
                        {t("timeApprox", { n: estMinutes(s) })}
                      </span>
                      <span className="tnum">
                        {mastery !== undefined ? t("masteryPct", { n: mastery }) : t("notPracticed")}
                      </span>
                    </div>
                    {mastery !== undefined && <MasteryBar pct={mastery} />}
                  </div>
                </div>
              );
            }}
            renderAction={(s) => (
              <Button variant="patina" className="mt-md w-full" onClick={() => start(s)}>
                <Icon name="mic" size={20} />
                {t("startExercise")}
              </Button>
            )}
          />
        </div>
      ) : (
        <div className="mt-md" data-testid="scenario-list">
          {(groups ?? [{ cat: null, items: list }]).map((g, gi) => (
            <section key={g.cat?.id ?? `flat-${gi}`}>
              {g.cat && (
                <h2 className="mt-md mb-xs flex items-center gap-sm text-sm font-medium text-muted first:mt-0">
                  <Icon name={g.cat.icon} size={16} />
                  {g.cat.label[lang]}
                </h2>
              )}
              <ul className="flex flex-col">
                {g.items.map((s) => {
                  const mastery = masteryById.get(s.id);
                  return (
                    <li key={s.id} className="border-b hairline">
                      <button
                        onClick={() => start(s)}
                        className="group flex w-full items-center gap-md py-md text-left transition-colors hover:bg-surface/50 -mx-sm px-sm rounded-(--radius-control)"
                      >
                        <span className="flex-1 min-w-0">
                          <span className="block truncate font-medium text-ink">{s.title[lang]}</span>
                          <span className="mt-xs block truncate text-xs text-muted">
                            {SKILLS[s.category].trains[lang]}
                          </span>
                          <span className="mt-xs flex items-center gap-sm text-xs text-muted">
                            <span className="rounded-full border border-line px-sm py-px font-medium">
                              {t(DIFFICULTY_LABEL[s.difficulty])}
                            </span>
                            <span className="flex items-center gap-xs">
                              <Icon name="clock" size={12} />
                              {t("timeApprox", { n: estMinutes(s) })}
                            </span>
                            <span className="tnum">
                              {mastery !== undefined ? t("masteryPct", { n: mastery }) : t("notPracticed")}
                            </span>
                          </span>
                          {/* "Not practiced yet" already says it; an empty bar
                              under it only repeated the point. */}
                          {mastery !== undefined && (
                            <span className="mt-sm block max-w-[224px]">
                              <MasteryBar pct={mastery} />
                            </span>
                          )}
                        </span>
                        <Icon
                          name="arrowRight"
                          size={20}
                          className="shrink-0 text-faint transition-colors group-hover:text-ink"
                        />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

/** Thin completion bar: neutral track, patina fill (gold stays on borders/logo/icons). */
function MasteryBar({ pct }: { pct: number }) {
  return (
    <span className="mt-sm block h-xs overflow-hidden rounded-full bg-surface-2">
      <span className="block h-full rounded-full bg-patina" style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
    </span>
  );
}

/** Card-shaped placeholders on the dark theme while IndexedDB loads history. */
function ScenariosSkeleton({ title }: { title: string }) {
  return (
    <div className="pt-md lg:pt-0" aria-busy="true">
      <h1 className="text-2xl font-semibold text-ink">{title}</h1>
      <div className="mt-xs h-md w-[208px] animate-pulse rounded bg-surface-2" />
      <div className="mt-md h-tap animate-pulse rounded-(--radius-control) bg-surface" />
      <div className="mt-sm flex gap-sm">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-xl w-mic animate-pulse rounded-full bg-surface" />
        ))}
      </div>
      <div className="mt-md lg:mx-auto lg:max-w-(--container-md)">
        <div className="h-[416px] animate-pulse box bg-surface" />
      </div>
    </div>
  );
}

/** Part of Pro: everyone else sees the offer instead (see components/Paywall). */
export function Scenarios() {
  return (
    <ProOnly>
      <ScenariosScreen />
    </ProOnly>
  );
}
