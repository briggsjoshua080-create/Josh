import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import { wordAtIndex } from "@/lib/daily";
import { SCENARIOS } from "@/data/scenarios";
import { SpeechSession, speechSupported } from "@/lib/speech";
import { mergeLegs, type Leg } from "@/lib/legs";
import { getHoldsUnsavedWork, setHoldsUnsavedWork } from "@/lib/appUpdate";
import { type Scenario } from "@/lib/types";
import { dailyPathState, dailyWordIndex, dailyScenarioId, requestPersistentStorage } from "@/lib/db";
import { saveTake } from "@/lib/take";
import {
  clearDraft,
  draftResumable,
  loadDraft,
  saveDraft,
  takeDiscardOnUnmount,
  type DraftInput,
} from "@/lib/draft";
import { useWakeLock } from "@/lib/useWakeLock";
import { useToday } from "@/lib/useToday";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { RecordRing, ringZone } from "@/components/RecordRing";
import { Waveform } from "@/components/Waveform";
import { CoachListening } from "@/components/CoachListening";
import { LoadError } from "@/components/LoadError";

type Phase = "idle" | "recording" | "paused" | "analyzing";

function fmtTime(sec: number): string {
  return `${Math.floor(sec / 60)}:${String(Math.round(sec) % 60).padStart(2, "0")}`;
}

export function Session() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const kind = params.get("kind") === "scenario" ? "scenario" : "daily";
  const scenarioId = params.get("id");
  const scenario = kind === "scenario" ? SCENARIOS.find((s) => s.id === scenarioId) : undefined;

  // The daily challenge is a random pick persisted per calendar date — the
  // same lookup Today.tsx uses, so both screens agree on today's scenario.
  // The path day is read from the database, not from the URL: a Today screen
  // left open overnight (or an edited link) carried a stale ?day= into the
  // saved session.
  const [daily, setDaily] = useState<{ day: number; scenario: Scenario | null } | null>(null);
  // Today's word is a persisted random draw, so it has to come from IndexedDB
  // rather than from `day` — same row the Today screen reads, same word.
  const [wordIndex, setWordIndex] = useState<number | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // The recorder left open overnight (idle) used to keep yesterday's challenge
  // and word, and save today's take against them. The date is re-checked on
  // return to the foreground and at midnight.
  const today = useToday();
  /** Mirrors `phase` (declared below) for the loader, which must never swap
   *  the prompt out from under a take that has already begun. */
  const phaseRef = useRef<string>("idle");
  useEffect(() => {
    if (kind !== "daily") return;
    if (phaseRef.current !== "idle") return;
    let live = true;
    (async () => {
      try {
        const { day } = await dailyPathState();
        const [id, index] = await Promise.all([dailyScenarioId(day, today), dailyWordIndex(today)]);
        if (phaseRef.current !== "idle") return;
        if (!live) return;
        setDaily({ day, scenario: SCENARIOS.find((s) => s.id === id) ?? null });
        setWordIndex(index);
      } catch (err) {
        // Used to leave the recording screen on its skeleton forever.
        console.error("Session: failed to load today's challenge", err);
        if (live) setLoadFailed(true);
      }
    })();
    return () => {
      live = false;
    };
  }, [kind, attempt, today]);
  const dailyScenario = daily?.scenario ?? null;
  const day = daily?.day ?? 1;
  const word = wordIndex === null ? undefined : wordAtIndex(wordIndex, lang);

  const active = scenario ?? dailyScenario;
  const promptTitle = active?.title[lang] ?? "";
  const promptText = active?.prompt[lang] ?? "";
  const targetSec = active?.targetSec ?? [45, 90];

  const [phase, setPhase] = useState<Phase>("idle");
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  const [finalText, setFinalText] = useState("");
  const [interim, setInterim] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<
    "mic" | "unsupported" | "saveFailed" | "recognition" | "interrupted" | "restored" | null
  >(null);
  const [typed, setTyped] = useState("");
  const [showType, setShowType] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  const speechRef = useRef<SpeechSession | null>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const levelRef = useRef(0);
  const transcriptBoxRef = useRef<HTMLDivElement>(null);
  /** Set the instant Finish is pressed, so a second tap can't start a second finish. */
  const finishingRef = useRef(false);
  const [finishing, setFinishing] = useState(false);
  /** Words recognised so far when a Finish was judged too short (shown by the button). */
  const [shortCount, setShortCount] = useState<number | null>(null);
  /** Completed legs of this recording — a new leg starts each time a pause or
   *  a "too short" retry ends the previous one; Finish merges them all. */
  const legsRef = useRef<Leg[]>([]);
  /** When the current leg stopped, so resuming can measure the pause it opened. */
  const legEndedAtRef = useRef<number | null>(null);
  /** Whether any of this transcript was typed, which makes pace unscoreable. */
  const usedTypingRef = useRef(false);
  /** Wall-clock anchor for the on-screen timer, spanning pauses. */
  const recordingStartedAtRef = useRef<number | null>(null);
  const supported = speechSupported();

  /** Ring is full at 1.5× the target ceiling (at least +60s) — the hard "wrap it up" line. */
  const maxSec = Math.max(targetSec[1] + 60, Math.round(targetSec[1] * 1.5));

  // The clock keeps running while paused, because paused time now counts toward
  // the recording the same way silence on-mic does.
  //
  // Derived from a wall-clock anchor rather than by counting ticks: the interval
  // is torn down and rebuilt on every phase change, and each teardown discarded
  // the sub-second remainder. After a few pause/resume cycles the ring read up
  // to a second per leg BELOW the duration the score is computed from, so the
  // "wrap it up" warning could fail to fire on a recording that was over the max.
  useEffect(() => {
    if (phase !== "recording" && phase !== "paused") return;
    if (recordingStartedAtRef.current === null) recordingStartedAtRef.current = Date.now();
    const tick = () =>
      setElapsed(Math.floor((Date.now() - (recordingStartedAtRef.current ?? Date.now())) / 1000));
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    // Scroll the transcript strip only. scrollIntoView also scrolled the page
    // itself every time a word arrived, so the screen shifted under a finger
    // that was reaching for Finish.
    const box = transcriptBoxRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [finalText, interim]);

  // Hold off an auto-update reload while a take exists only in memory. Paused
  // and analyzing count: the legs aren't saved until finish() writes them.
  useEffect(() => {
    setHoldsUnsavedWork(phase === "recording" || phase === "paused" || phase === "analyzing");
  }, [phase]);

  // Closing or reloading the tab mid-take would lose it just the same.
  useEffect(() => {
    if (phase !== "recording" && phase !== "paused") return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [phase]);

  // Released on unmount only. As a cleanup on the effect above it would run on
  // every phase change — so tapping Pause would flip the hold off for an
  // instant, and an update waiting behind it would reload and take the
  // unsaved take with it. Exactly the case the hold exists to prevent.
  useEffect(() => () => setHoldsUnsavedWork(false), []);

  // ——— Draft: the take on disk while it is being recorded ———
  //
  // Before this the take lived only in memory until Finish, so a dead battery,
  // iOS reclaiming the app, or one swipe back lost the whole speech.

  /** Set once the take is saved or discarded: nothing may write a draft for it after that. */
  const takeClosedRef = useRef(false);

  /** The take as it stands, or null when there is nothing worth keeping. */
  function currentDraft(): DraftInput | null {
    if (takeClosedRef.current) return null;
    const live = speechRef.current?.snapshot();
    const legs: Leg[] = live
      ? [...legsRef.current, { ...live, pausedAfterMs: 0 }]
      : legsRef.current;
    if (!legs.some((l) => l.segments.some((s) => s.text.trim()))) return null;
    const refId = kind === "daily" ? dailyScenario?.id : (scenarioId ?? undefined);
    if (!refId) return null;
    return {
      kind,
      refId,
      day: kind === "daily" ? day : undefined,
      lang,
      promptTitle,
      promptText,
      wordOfDay: word?.word,
      legs,
      usedTyping: usedTypingRef.current,
    };
  }
  // Listeners are registered once; they must call the latest closure.
  const persistRef = useRef<() => void>(() => {});
  persistRef.current = () => {
    const d = currentDraft();
    if (d) saveDraft(d);
  };

  // While recording, write at most once a second as the words arrive.
  const draftTimerRef = useRef<number | null>(null);
  useEffect(() => {
    if (phase !== "recording" && phase !== "paused") return;
    if (draftTimerRef.current !== null) return;
    draftTimerRef.current = window.setTimeout(() => {
      draftTimerRef.current = null;
      persistRef.current();
    }, 1000);
  }, [finalText, interim, phase]);

  // And immediately whenever the page may be about to be frozen or killed.
  useEffect(() => {
    const flush = () => {
      if (getHoldsUnsavedWork()) persistRef.current();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
    };
  }, []);

  // Leaving the screen by any route (an edge swipe back, the Android back
  // button) used to stop the recorder and drop the take. Now it is kept as a
  // draft, which the banner offers back. Only the shell's own "discard and
  // leave" confirm really throws it away.
  useEffect(
    () => () => {
      if (draftTimerRef.current !== null) window.clearTimeout(draftTimerRef.current);
      // Unconditional on purpose: the cleanup above that releases the
      // unsaved-work hold runs first, so that flag is already false here.
      // currentDraft() itself returns nothing once the take is saved or
      // discarded, or when nothing was said.
      if (takeDiscardOnUnmount()) clearDraft();
      else persistRef.current();
      speechRef.current?.stop();
    },
    [],
  );

  // ——— Interruptions ———
  //
  // A call, Siri, an alarm, a lock or a dropped headset takes the microphone.
  // The screen used to keep pulsing "Recording" through it, drop the phrase in
  // flight, and count the call as speaking time. Now the take pauses (the time
  // away counts as a pause, exactly like tapping Pause) and says so.
  const interruptRef = useRef<() => void>(() => {});
  interruptRef.current = () => {
    if (!speechRef.current || finishingRef.current) return;
    pause();
    persistRef.current();
    setError("interrupted");
  };
  useEffect(() => {
    if (phase !== "recording") return;
    // visibilitychange only, never blur: pulling down Control Center or
    // Notification Center must not pause a take.
    const onVisibility = () => {
      if (document.visibilityState === "hidden") interruptRef.current();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [phase]);

  // Keep the screen on while speaking: hands-free takes outlast a 30 s auto-lock.
  useWakeLock(phase === "recording");

  // ——— Restore an unfinished take for this same challenge ———
  const restoredRef = useRef(false);
  useEffect(() => {
    if (restoredRef.current || phase !== "idle") return;
    const refId = kind === "daily" ? dailyScenario?.id : scenarioId;
    if (!refId) return;
    restoredRef.current = true;
    const d = loadDraft();
    if (!d || d.kind !== kind || d.refId !== refId || d.lang !== lang || !draftResumable(d)) return;
    legsRef.current = d.legs;
    usedTypingRef.current = d.usedTyping;
    takeClosedRef.current = false;
    const merged = mergeLegs(d.legs);
    // The time the app was gone is not part of the take: the paused clock
    // restarts from now, at the length the take had reached.
    recordingStartedAtRef.current = Date.now() - Math.round(merged.durationSec * 1000);
    legEndedAtRef.current = Date.now();
    setFinalText(merged.segments.map((s) => s.text).join(" "));
    setElapsed(Math.floor(merged.durationSec));
    setPhase("paused");
    setError("restored");
  }, [kind, scenarioId, dailyScenario, lang, phase]);

  // The daily scenario resolves from IndexedDB (same draw Today.tsx made) —
  // usually near-instant, but the recording UI must wait for the real prompt
  // and target window rather than flash a placeholder one.
  if (loadFailed) {
    return (
      <LoadError
        onRetry={() => {
          setLoadFailed(false);
          setAttempt((n) => n + 1);
        }}
      />
    );
  }

  // A stale or edited link to a scenario that does not exist used to open a
  // recorder with no prompt, then save the take with an empty prompt.
  if (kind === "scenario" && !scenario) {
    return (
      <div className="pt-2 lg:pt-0">
        <div className="box mt-8 flex flex-col items-center gap-4 p-6 text-center">
          <Icon name="info" size={22} className="text-bad" />
          <p role="alert" className="text-sm text-muted">
            {t("scenarioMissing")}
          </p>
          <Link to="/scenarios" className="inline-flex min-h-11 items-center text-sm text-accent underline underline-offset-4">
            {t("anotherScenario")}
          </Link>
        </div>
      </div>
    );
  }

  if (kind === "daily" && !dailyScenario) {
    return (
      <div className="pt-2 lg:pt-0">
        <div className="skeleton h-4 w-40" />
        <div className="skeleton mt-3 h-24" />
        <div className="mt-10 flex flex-1 flex-col items-center justify-center py-10">
          <div className="skeleton h-24 w-24 rounded-full" />
        </div>
      </div>
    );
  }

  async function start(resume = false) {
    setError(supported ? null : "unsupported");
    if (!resume) {
      takeClosedRef.current = false;
      legsRef.current = [];
      legEndedAtRef.current = null;
      usedTypingRef.current = false;
      setFinalText("");
      setInterim("");
      setElapsed(0);
      recordingStartedAtRef.current = null;
    } else if (legEndedAtRef.current !== null && legsRef.current.length > 0) {
      // Charge the time spent paused to the leg it followed, so the merge can
      // treat it the same way it treats silence on-mic.
      const paused = Date.now() - legEndedAtRef.current;
      const legs = legsRef.current;
      legs[legs.length - 1] = { ...legs[legs.length - 1], pausedAfterMs: paused };
      legEndedAtRef.current = null;
    }
    // Resuming from a pause (or a "too short" retry) picks the transcript up
    // where the previous leg left off, so the words already said aren't lost.
    const prefix = resume ? legsRef.current.flatMap((l) => l.segments.map((s) => s.text)).join(" ") : "";
    const session = new SpeechSession(lang, {
      onTranscript: (final, inter) => {
        setFinalText(prefix ? `${prefix} ${final}`.trim() : final);
        setInterim(inter);
      },
      onLevel: (level) => {
        levelRef.current = level;
        glowRef.current?.style.setProperty("--level", String(level));
      },
      onError: (code) => {
        if (code === "not-allowed") {
          // Actually tear the session down: it otherwise keeps its pause
          // interval and (where the mic itself was granted) its media stream,
          // leaving the browser's recording indicator lit with no way to clear
          // it — and start() would orphan it beyond reach.
          speechRef.current?.stop();
          speechRef.current = null;
          setError("mic");
          setPhase("idle");
        } else if (code === "unsupported") {
          setError("unsupported");
        } else if (code === "unknown") {
          // A dropped headset or blocked speech service used to be invisible:
          // the UI kept pulsing and the timer climbing while nothing recorded.
          setError("recognition");
        }
      },
      onInterrupted: () => interruptRef.current(),
    });
    speechRef.current = session;
    setPhase("recording");
    await session.start();
  }

  /**
   * Stops the live recognizer (if any) and folds its result into legsRef.
   * `flush` waits briefly for words the engine is still finalising — used by
   * Finish, where the last sentence decides whether the take is long enough.
   */
  async function stopLeg(flush = false) {
    const rec = speechRef.current;
    if (rec) {
      speechRef.current = null;
      const result = flush ? await rec.finalize() : rec.stop();
      legEndedAtRef.current = Date.now();
      legsRef.current = [
        ...legsRef.current,
        {
          segments: result.segments,
          pauses: result.pauses,
          durationSec: result.durationSec,
          speech: result.speech,
          audio: result.audio,
          pausedAfterMs: 0,
        },
      ];
    }
    return mergeLegs(legsRef.current);
  }

  function pause() {
    if (!speechRef.current) return;
    void stopLeg();
    setShortCount(null);
    setPhase("paused");
  }

  function discardNow() {
    takeClosedRef.current = true;
    clearDraft();
    speechRef.current?.stop();
    speechRef.current = null;
    legsRef.current = [];
    legEndedAtRef.current = null;
    usedTypingRef.current = false;
    recordingStartedAtRef.current = null;
    setConfirmingDiscard(false);
    setShortCount(null);
    setPhase("idle");
    setError(null);
    setFinalText("");
    setInterim("");
    setElapsed(0);
  }

  async function finish() {
    // One tap, one finish: the button answers immediately ("Wrapping up…")
    // and ignores repeat taps while the last words are collected.
    if (finishingRef.current) return;
    finishingRef.current = true;
    setFinishing(true);
    setShortCount(null);
    try {
      const merged = await stopLeg(true);
      const transcript = merged.segments.map((s) => s.text).join(" ");
      const words = transcript.trim().split(/\s+/).filter(Boolean).length;
      if (words < 10) {
        // Don't throw the recording away — pick the mic back up so what's
        // already been said keeps counting toward the ten-word minimum. The
        // reason is shown right by the button: up at the top of the screen it
        // was usually out of view, so the tap just looked like it had failed.
        await start(true);
        setShortCount(words);
        return;
      }

      setPhase("analyzing");
      try {
        await saveAndGo();
      } catch (err) {
        // A failed write used to leave the user on an animation with no button
        // and no message, and reloading destroyed the take. The legs are still
        // in legsRef, so Finish can simply be tried again.
        console.error("Session: failed to save recording", err);
        setError("saveFailed");
        setPhase("paused");
      }
    } finally {
      finishingRef.current = false;
      setFinishing(false);
    }
  }

  async function saveAndGo() {
    const id = await saveTake({
      kind,
      refId: kind === "daily" ? dailyScenario!.id : scenarioId!,
      day: kind === "daily" ? day : undefined,
      lang,
      promptTitle,
      promptText,
      wordOfDay: word?.word,
      legs: legsRef.current,
      usedTyping: usedTypingRef.current,
    });
    // Saved for real: the draft has done its job, and must never be offered
    // back (that would store the same take twice).
    takeClosedRef.current = true;
    clearDraft();

    // Now that there is something worth keeping, ask the browser not to evict
    // it. Deliberately after the first successful save: any prompt then arrives
    // attached to work the user just did, not on a cold first launch.
    void requestPersistentStorage();

    navigate(`/feedback/${id}?fresh=1`, { replace: true });
  }

  function injectTyped() {
    const text = typed.trim();
    if (!text) return;
    usedTypingRef.current = true;
    const hook = (window as unknown as Record<string, unknown>).__fakundiaeInjectSpeech;
    if (typeof hook === "function") (hook as (t: string) => void)(text);
    setTyped("");
  }

  const zone = ringZone(elapsed, targetSec, maxSec);

  return (
    <div className="flex min-h-[calc(100dvh-160px)] flex-col pt-2 lg:min-h-[calc(100dvh-120px)] lg:pt-0">
      {/* Prompt */}
      <div className="border-b hairline pb-5">
        <p className="text-sm text-muted">{promptTitle}</p>
        <p className="lectern mt-2 text-lg leading-relaxed text-ink/90">{promptText}</p>
        {word && phase !== "analyzing" && (
          <p className="mt-3 flex items-center gap-1.5 text-sm text-accent-dim">
            <Icon name="sparkle" size={14} />
            {t("useWord", { w: word.word })}
          </p>
        )}
      </div>

      {/* Errors */}
      {error === "mic" && <Notice tone="bad">{t("micDenied")}</Notice>}
      {error === "unsupported" && <Notice tone="warn">{t("speechUnsupported")}</Notice>}
      {error === "saveFailed" && <Notice tone="bad">{`${t("saveFailedTitle")} ${t("saveFailedBody")}`}</Notice>}
      {error === "recognition" && <Notice tone="bad">{t("recognitionLost")}</Notice>}
      {error === "interrupted" && <Notice tone="warn">{t("takeInterrupted")}</Notice>}
      {error === "restored" && <Notice tone="warn">{t("takeRestored")}</Notice>}

      {/* Body */}
      {phase === "idle" && (
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
          <p className="text-xl font-medium text-ink">{t("ready")}</p>
          <p className="mt-2 max-w-xs text-sm text-muted">{t("micHint")}</p>
          <button
            onClick={() => start()}
            aria-label={t("startRecording")}
            className="mt-10 flex h-24 w-24 items-center justify-center rounded-full bg-patina text-accent-ink transition-colors duration-150 hover:brightness-105 active:bg-patina-dark active:text-vellum"
          >
            <Icon name="mic" size={38} />
          </button>
          <p className="mt-4 text-sm font-medium text-muted">{t("startRecording")}</p>
        </div>
      )}

      {phase === "recording" && (
        <div className="flex flex-1 flex-col py-6">
          {/* Recording indicator: 8px bole dot, 2s pulse */}
          <div className="flex items-center justify-center">
            <span className="flex items-center gap-2 text-sm text-muted">
              <span className="rec-pulse h-2 w-2 rounded-full bg-bole" />
              {t("recordingLabel")}
            </span>
          </div>

          {/* Central gauge — mic-level glow now lives on the ring, not the button */}
          <div className="mt-5 flex flex-col items-center">
            <div ref={glowRef} className="spotlight-glow rounded-full">
              <RecordRing elapsed={elapsed} ideal={targetSec} maxSec={maxSec} />
            </div>
            <div className="tnum mt-3 flex items-center gap-4 text-xs text-muted">
              <span>{t("idealRange", { a: fmtTime(targetSec[0]), b: fmtTime(targetSec[1]) })}</span>
              <span aria-hidden="true">·</span>
              <span>{t("maxTime", { t: fmtTime(maxSec) })}</span>
            </div>
            {zone === "max" && (
              <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-bad" data-testid="over-max">
                <span className="rec-pulse h-1.5 w-1.5 rounded-full bg-bad" />
                {t("overMaxHint")}
              </p>
            )}
          </div>

          {/* Live transcript: capped strip, top fade, interim words fade in */}
          <div
            ref={transcriptBoxRef}
            className="box box-border mt-5 min-h-24 overflow-y-auto p-5"
            style={{
              maxHeight: 160,
              maskImage: "linear-gradient(to bottom, transparent 0, black 40px)",
              WebkitMaskImage: "linear-gradient(to bottom, transparent 0, black 40px)",
            }}
          >
            <p
              className="lectern text-base text-ink"
              style={{ lineHeight: 1.7, overflowWrap: "break-word" }}
              data-testid="live-transcript"
            >
              {finalText}{" "}
              <span key={interim} className="fade-in-word text-faint">
                {interim}
              </span>
              {!finalText && !interim && <span className="text-faint">{t("waitingForSpeech")}</span>}
            </p>
          </div>

          {/* Live level waveform — visual confirmation the mic is capturing */}
          <div className="mt-3">
            <Waveform levelRef={levelRef} />
          </div>

          {(error === "unsupported" || showType) && (
            <div className="mt-4 flex gap-2">
              <input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && injectTyped()}
                placeholder={t("typeFallbackLabel")}
                aria-label={t("typeFallbackLabel")}
                data-testid="typed-fallback"
                className="box-control h-11 flex-1 px-4 text-base"
              />
              <Button variant="ghost" onClick={injectTyped}>
                {t("typeFallbackSubmit")}
              </Button>
            </div>
          )}

          {error !== "unsupported" && (
            <button
              onClick={() => setShowType((v) => !v)}
              className="mt-1 flex min-h-11 items-center gap-1.5 self-center px-3 text-xs text-muted transition-colors hover:text-ink"
            >
              <Icon name="keyboard" size={14} />
              {t("typeInstead")}
            </button>
          )}

          {/* Pinned to the bottom of the screen: on a phone the controls used to
              sit below the fold while you were speaking. */}
          <div className="sticky bottom-0 -mx-5 mt-4 flex flex-col items-center gap-1 bg-bg/95 px-5 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-2 backdrop-blur-sm lg:mx-0 lg:px-0">
            <div className="flex items-center gap-2">
              <button
                onClick={pause}
                className="flex min-h-11 items-center gap-1.5 px-3 text-sm text-muted transition-colors hover:text-ink"
              >
                <Icon name="pause" size={14} />
                {t("pauseRecording")}
              </button>
              <button
                onClick={() => setConfirmingDiscard(true)}
                className="flex min-h-11 items-center gap-1.5 px-3 text-sm text-muted transition-colors hover:text-ink"
              >
                <Icon name="x" size={14} />
                {t("discard")}
              </button>
            </div>
            {shortCount !== null && (
              <p role="status" className="mb-1 text-center text-sm text-warn" data-testid="too-short">
                {t("tooShortCount", { n: shortCount })}
              </p>
            )}
            <button
              onClick={finish}
              disabled={finishing}
              aria-busy={finishing}
              data-testid="finish-recording"
              className="flex h-14 w-full touch-manipulation items-center justify-center gap-2 rounded-(--radius-pill) border border-bronze bg-claret text-base font-medium text-vellum transition-transform duration-150 active:scale-[0.98] disabled:opacity-80"
            >
              {finishing ? t("finishingTake") : t("stopRecording")}
            </button>
          </div>
        </div>
      )}

      {phase === "paused" && (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 py-12 text-center">
          <p className="tnum text-lg text-muted">{fmtTime(elapsed)}</p>
          <p className="text-base font-medium text-ink">{t("pausedLabel")}</p>
          <Button variant="patina" size="lg" className="w-full" onClick={() => start(true)}>
            <Icon name="mic" size={18} />
            {t("resumeRecording")}
          </Button>
          <Button
            variant="ghost"
            className="w-full touch-manipulation"
            onClick={finish}
            disabled={finishing}
            aria-busy={finishing}
            data-testid="finish-recording"
          >
            <Icon name="check" size={16} />
            {finishing ? t("finishingTake") : t("stopRecording")}
          </Button>
          <button
            onClick={() => setConfirmingDiscard(true)}
            className="flex min-h-11 items-center gap-1.5 px-3 text-sm text-muted transition-colors hover:text-ink"
          >
            <Icon name="x" size={14} />
            {t("discard")}
          </button>
        </div>
      )}

      {phase === "analyzing" && (
        <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
          <CoachListening />
          <p className="mt-6 text-lg text-ink">{t("analyzing")}</p>
        </div>
      )}

      <ConfirmDialog
        open={confirmingDiscard}
        title={t("discardConfirmTitle")}
        confirmLabel={t("discardConfirmYes")}
        cancelLabel={t("discardConfirmCancel")}
        onCancel={() => setConfirmingDiscard(false)}
        onConfirm={discardNow}
      >
        {t("discardConfirmBody")}
      </ConfirmDialog>
    </div>
  );
}

function Notice({ tone, children }: { tone: "bad" | "warn"; children: string }) {
  return (
    <p
      role="alert"
      className={`mt-4 rounded-(--radius-control) px-4 py-3 text-sm ${
        tone === "bad" ? "bg-bad/10 text-bad" : "bg-warn/10 text-warn"
      }`}
    >
      {children}
    </p>
  );
}
