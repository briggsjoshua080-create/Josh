import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link } from "react-router-dom";
import { CANCEL_PATH, LEGAL_PATHS, WITHDRAW_PATH } from "@/legal/pages";
import { PRO_ENABLED } from "@/lib/plan";
import { AnimatePresence, MotionConfig, motion, useInView } from "motion/react";
import { useI18n } from "@/lib/i18n";
import { useAccount } from "@/lib/account";
import { appHref } from "@/lib/appBase";
import { markEntry } from "@/lib/appEntry";
import { currentInstallContext } from "@/lib/platform";
import { buttonClass } from "@/components/Button";
import { FakundiaeMark } from "@/components/FakundiaeMark";
import { LANDING_COPY, type LandingCopy } from "./landing/copy";
import { ScenePhone, StickyPhone, type SceneId } from "./landing/PhoneScenes";
import { InstallGuide } from "./landing/InstallGuide";
import { FeedbackTour } from "./landing/FeedbackTour";
import "./landing/landing.css";

/**
 * The front door: what every signed-out visitor sees at `/`, most of them
 * arriving from a link on social media. Product first (two scenes of the real
 * app on a drawn phone, then the whole feedback screen driven by scrolling), then what's inside, questions, and an install guide
 * that starts on the visitor's own device. "Get the app" leads to the sign-in at /app/signin.
 */

const WIDE = "(min-width: 1024px)";

function useWide(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(WIDE);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
}

const EASE = [0.16, 1, 0.3, 1] as const;

function Hero({ c, ctaRef }: { c: LandingCopy; ctaRef: React.RefObject<HTMLDivElement | null> }) {
  const rise = (delay: number) => ({
    initial: { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.9, delay, ease: EASE },
  });
  return (
    <section className="landing-spotlight landing-hero">
      <div className="landing-wrap grid items-center gap-xl pb-3xl pt-xl lg:grid-cols-[1fr_auto] lg:pb-3xl lg:pt-3xl">
        <div className="flex max-w-[640px] flex-col gap-lg">
          <motion.h1 className="landing-display lectern text-ink" {...rise(0.15)}>
            {c.heroTitle}
          </motion.h1>
          <motion.p className="max-w-[34rem] text-lg leading-28 text-muted" {...rise(0.3)}>
            {c.heroBody}
          </motion.p>
          <motion.div ref={ctaRef} className="flex flex-col items-start gap-ms" {...rise(0.45)}>
            <a href={appHref("/signin")} className={buttonClass("patina", "lg")}>
              {c.getApp}
            </a>
            <p className="text-sm text-faint">{PRO_ENABLED ? c.heroNotePro : c.heroNote}</p>
          </motion.div>
        </div>
        <FakundiaeMark className="landing-hero-mark" />
      </div>
    </section>
  );
}

function Step({
  i,
  c,
  wide,
  onActive,
}: {
  i: SceneId;
  c: LandingCopy;
  wide: boolean;
  onActive: (i: SceneId) => void;
}) {
  const ref = useRef<HTMLLIElement>(null);
  // The middle fifth of the screen decides which scene is "on".
  const inView = useInView(ref, { margin: "-40% 0px -40% 0px" });
  useEffect(() => {
    if (inView) onActive(i);
  }, [inView, i, onActive]);
  const scene = c.scenes[i];
  return (
    <li ref={ref} className="landing-step flex flex-col gap-lg">
      <div className="flex max-w-[30rem] flex-col gap-sm">
        <span className="lectern text-lg text-accent tnum" aria-hidden="true">
          {i + 1}
        </span>
        <h3 className="lectern text-2xl leading-32 text-ink lg:text-3xl ">{scene.title}</h3>
        <p className="text-base leading-24 text-muted lg:text-lg lg:leading-28">{scene.body}</p>
      </div>
      {!wide && (
        <div className="flex justify-center">
          <ScenePhone scene={i} c={c} active={inView} />
        </div>
      )}
    </li>
  );
}

function Scenes({ c }: { c: LandingCopy }) {
  const wide = useWide();
  const [active, setActive] = useState<SceneId>(0);
  const ids: SceneId[] = [0, 1];
  return (
    <section className="landing-wrap py-3xl" aria-labelledby="scenes-title">
      <h2 id="scenes-title" className="lectern mb-2xl text-3xl text-ink">
        {c.scenesTitle}
      </h2>
      <div className="lg:grid lg:grid-cols-[1fr_320px] lg:gap-3xl">
        <ol className="flex flex-col gap-3xl lg:gap-0">
          {ids.map((i) => (
            <Step key={i} i={i} c={c} wide={wide} onActive={setActive} />
          ))}
        </ol>
        {wide && (
          <div className="landing-sticky">
            <StickyPhone scene={active} c={c} />
          </div>
        )}
      </div>
    </section>
  );
}

function Inside({ c }: { c: LandingCopy }) {
  return (
    <section className="landing-wrap py-3xl" aria-labelledby="inside-title">
      <h2 id="inside-title" className="lectern mb-2xl text-3xl text-ink">
        {c.insideTitle}
      </h2>
      <ul className="grid gap-xl sm:grid-cols-2 sm:gap-x-3xl">
        {c.inside.map((item) => (
          <li key={item.title} className="flex max-w-[28rem] flex-col gap-sm">
            <h3 className="flex items-baseline gap-ms">
              <span className="lectern text-4xl text-accent tnum">{item.n}</span>
              <span className="text-lg font-medium text-ink">{item.title}</span>
            </h3>
            <p className="text-base leading-24 text-muted">{item.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Faq({ c }: { c: LandingCopy }) {
  return (
    <section className="landing-wrap py-3xl" aria-labelledby="faq-title">
      <h2 id="faq-title" className="lectern mb-xl text-3xl text-ink">
        {c.faqTitle}
      </h2>
      <div className="max-w-[46rem]">
        {(PRO_ENABLED ? [c.faqPro, ...c.faq.slice(1)] : c.faq).map((item) => (
          <details key={item.q} className="disclosure border-b hairline">
            <summary className="flex min-h-cta cursor-pointer list-none items-center justify-between gap-md py-ms text-lg text-ink hover:text-accent">
              {item.q}
              <svg className="disclosure-chevron shrink-0 text-accent" viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </summary>
            <p className="max-w-[40rem] pb-md text-base leading-24 text-muted">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

/** Its own MotionConfig: App.tsx has none, so the first download carries no Motion. */
export default function Landing() {
  return (
    <MotionConfig reducedMotion="user">
      <LandingPage />
    </MotionConfig>
  );
}

function LandingPage() {
  const { lang, setLang } = useI18n();
  // Signed-in visitors see the website too; the header takes them back in.
  const signedIn = !!useAccount().account?.verified;
  const c = LANDING_COPY[lang];
  const [ctx] = useState(currentInstallContext);
  const heroCta = useRef<HTMLDivElement>(null);
  const install = useRef<HTMLElement>(null);
  const heroVisible = useInView(heroCta);
  const installVisible = useInView(install, { margin: "0px 0px -20% 0px" });
  // Wait for the hero to render before deciding; avoids a flash of the bar on load.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setReady(true), 600);
    return () => clearTimeout(id);
  }, []);

  // The app opens for visitors who came through this page.
  useEffect(markEntry, []);

  useEffect(() => {
    document.title = c.metaTitle;
  }, [c.metaTitle]);

  const showBar = ready && !heroVisible && !installVisible;

  return (
    <div className="landing relative min-h-svh bg-bg text-ink">
      <header className="landing-wrap absolute inset-x-0 top-0 z-10 flex min-h-cta items-center justify-between gap-md pt-safe">
        <a href="/" className="flex items-center gap-sm" aria-label="Fakundiae">
          <FakundiaeMark drawing={false} className="h-lg w-auto" />
          <span className="landing-wordmark">FAKUNDIAE</span>
        </a>
        <nav className="flex items-center gap-xs">
          <button
            type="button"
            onClick={() => setLang(lang === "en" ? "de" : "en")}
            aria-label={c.langSwitchLabel}
            lang={lang === "en" ? "de" : "en"}
            className="min-h-tap px-sm text-sm text-muted hover:text-ink"
          >
            {c.langSwitch}
          </button>
          {/* Into the app (a full page load: the app lives at /app). */}
          <a href={appHref("/signin")} className={buttonClass("ghost")}>
            {signedIn ? c.openApp : c.signIn}
          </a>
        </nav>
      </header>

      <main>
        <Hero c={c} ctaRef={heroCta} />
        <Scenes c={c} />
        <FeedbackTour c={c} />
        <Inside c={c} />
        <Faq c={c} />
        <section id="install" ref={install} className="landing-wrap scroll-mt-lg py-3xl" aria-labelledby="install-title">
          <div className="flex max-w-[40rem] flex-col gap-xl">
            <div className="flex flex-col gap-sm">
              <h2 id="install-title" className="lectern text-3xl text-ink">
                {c.installTitle}
              </h2>
              <p className="text-base leading-24 text-muted">{c.installBody}</p>
            </div>
            <InstallGuide c={c} ctx={ctx} />
          </div>
        </section>
      </main>

      <footer className="landing-wrap flex flex-wrap items-center justify-between gap-md border-t hairline py-xl pb-safe">
        <FakundiaeMark drawing={false} className="h-xl w-auto opacity-70" />
        <nav aria-label={c.legalNav} className="flex flex-wrap gap-x-lg text-sm text-muted">
          {(
            [
              [LEGAL_PATHS.imprint, c.imprint],
              [LEGAL_PATHS.privacy, c.privacy],
              [LEGAL_PATHS.cookies, c.cookies],
              [LEGAL_PATHS.terms, c.terms],
            ] as const
          ).map(([to, label]) => (
            <Link key={to} to={to} className="inline-flex min-h-tap items-center hover:text-ink">
              {label}
            </Link>
          ))}
          {PRO_ENABLED && (
            <>
              <Link to={CANCEL_PATH} className="inline-flex min-h-tap items-center hover:text-ink">
                {c.cancel}
              </Link>
              <Link to={WITHDRAW_PATH} className="inline-flex min-h-tap items-center hover:text-ink">
                {c.withdraw}
              </Link>
            </>
          )}
        </nav>
      </footer>

      <AnimatePresence>
        {showBar && ctx !== "installed" && (
          <motion.div
            className="fixed inset-x-0 bottom-0 z-10 border-t hairline bg-bg px-edge pb-safe pt-ms lg:hidden"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.3, ease: EASE }}
          >
            <a href={appHref("/signin")} className={`${buttonClass("patina", "lg")} w-full`}>
              {c.getApp}
            </a>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
