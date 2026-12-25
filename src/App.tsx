import { lazy, Suspense, useEffect, useState } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import FakundiaeSplash from "./components/FakundiaeSplash";
import { ResetPassword } from "./screens/ResetPassword";
import { ConfirmEmail } from "./screens/ConfirmEmail";
import { AuthScreen } from "./screens/AuthScreen";
import { Terms, Privacy, Imprint, Cookies, LegalRedirect } from "./screens/Legal";
import { CANCEL_PATH, LEGAL_PATHS, LEGACY_PATHS, WITHDRAW_PATH } from "./legal/pages";
import { PRO_ENABLED } from "./lib/plan";
import { Cancel } from "./screens/Cancel";
import { Withdraw } from "./screens/Withdraw";
import { PublicPage } from "./components/PublicPage";
import { useAccount } from "./lib/account";
import { isStandalone } from "./lib/install";
import { appHref, isAppPath } from "./lib/appBase";
import { mayEnterApp } from "./lib/appEntry";
import { getSnapshot } from "./lib/account";

// Two chunks, so each visitor downloads only their half: someone arriving
// from a link gets the landing page without the whole app, and a signed-in
// user never downloads the landing page. The launch splash covers the app's
// chunk loading for signed-in users.
const Landing = lazy(() => import("./screens/Landing"));
const SignedInApp = lazy(() => import("./SignedInApp"));

/**
 * Website or app, decided once per page load (crossing between them is a full
 * page load). See lib/appBase: under /app the router's basename is /app, so the
 * paths below are the same in both, and /terms means /app/terms in the app.
 */
const IN_APP = isAppPath(window.location.pathname);

/**
 * The app opens only for signed-in devices, installed apps and visitors who
 * came through the website (see lib/appEntry). The emailed-link pages stay open.
 */
const SENT_HOME =
  IN_APP &&
  !/^\/app\/(agb|datenschutz|impressum|cookies|terms|privacy|imprint|kuendigen|reset|confirm)\/?$/.test(window.location.pathname) &&
  !mayEnterApp({ signedIn: !!getSnapshot().account, installed: isStandalone() });

/** Leaves the website for the app, keeping the rest of the address. */
function ToApp() {
  const { pathname, search, hash } = useLocation();
  useEffect(() => {
    window.location.replace(appHref(pathname) + search + hash);
  }, [pathname, search, hash]);
  return <div className="min-h-svh bg-bg" />;
}

/**
 * The website's front door, for everyone in a browser tab, signed in or not.
 * An installed app opened at / (iOS keeps the address it was added from) goes
 * straight to the app instead.
 */
function Home() {
  if (isStandalone()) return <ToApp />;
  return (
    <Suspense fallback={<div className="min-h-svh bg-bg" />}>
      <Landing />
    </Suspense>
  );
}

/** The app: sign-in until the email is confirmed, then the app itself. */
function TheApp() {
  const { account } = useAccount();
  if (!account?.verified) return <AuthScreen />;
  return (
    <Suspense fallback={<div className="min-h-svh bg-bg" />}>
      <SignedInApp />
    </Suspense>
  );
}

export default function App() {
  // Launch splash: the mark draws itself every time the app opens. It covers
  // the app (fixed, z-9999) while it boots underneath, so there is never a
  // white flash. The website has its own opening and a visitor from a link
  // should not wait.
  const [splash, setSplash] = useState(IN_APP && !SENT_HOME);

  useEffect(() => {
    if (SENT_HOME) window.location.replace("/");
  }, []);
  if (SENT_HOME) return <div className="min-h-svh bg-bg" />;

  // No MotionConfig here: Motion is only used inside the two lazy chunks, and
  // each wraps itself in one (see Landing and SignedInApp), so the first
  // download doesn't carry Motion.
  return (
    <>
      {splash && <FakundiaeSplash onDone={() => setSplash(false)} />}
      <Routes>
        {/* Open to everyone, on the website and in the app: legal pages and
            the pages the emailed links land on. */}
        <Route path={LEGAL_PATHS.imprint} element={<PublicPage><Imprint /></PublicPage>} />
        <Route path={LEGAL_PATHS.privacy} element={<PublicPage><Privacy /></PublicPage>} />
        <Route path={LEGAL_PATHS.cookies} element={<PublicPage><Cookies /></PublicPage>} />
        <Route path={LEGAL_PATHS.terms} element={<PublicPage><Terms /></PublicPage>} />
        {/* The first, English-only addresses keep working. */}
        {Object.entries(LEGACY_PATHS).map(([from, to]) => (
          <Route key={from} path={from} element={<LegalRedirect to={to} />} />
        ))}
        {PRO_ENABLED && <Route path={CANCEL_PATH} element={<PublicPage><Cancel /></PublicPage>} />}
        {PRO_ENABLED && <Route path={WITHDRAW_PATH} element={<PublicPage><Withdraw /></PublicPage>} />}
        <Route path="/reset" element={<PublicPage><ResetPassword /></PublicPage>} />
        <Route path="/confirm" element={<PublicPage><ConfirmEmail /></PublicPage>} />
        {IN_APP ? (
          <Route path="*" element={<TheApp />} />
        ) : (
          <>
            <Route path="/" element={<Home />} />
            {/* Old addresses from before the app moved to /app (bookmarks,
                installs, /signin): same screen, new address. */}
            <Route path="*" element={<ToApp />} />
          </>
        )}
      </Routes>
    </>
  );
}
