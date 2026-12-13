import { lazy, Suspense, useState } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import FakundiaeSplash from "./components/FakundiaeSplash";
import { ResetPassword } from "./screens/ResetPassword";
import { ConfirmEmail } from "./screens/ConfirmEmail";
import { AuthScreen } from "./screens/AuthScreen";
import { Terms, Privacy } from "./screens/Legal";
import { PublicPage } from "./components/PublicPage";
import { useAccount } from "./lib/account";
import { isStandalone } from "./lib/install";

// Two chunks, so each visitor downloads only their half: someone arriving
// from a link gets the landing page without the whole app, and a signed-in
// user never downloads the landing page. The launch splash covers the app's
// chunk loading for signed-in users.
const Landing = lazy(() => import("./screens/Landing"));
const SignedInApp = lazy(() => import("./SignedInApp"));

/**
 * Signed out: `/` is the landing page for anyone without an account in a
 * browser tab. An installed app skips it (they've already chosen), and so does
 * someone who signed up but hasn't confirmed their email yet: they need the
 * waiting screen. Every other path, /signin included, is the sign-in screen.
 */
function showsLanding(pathname: string, hasAccount: boolean): boolean {
  return pathname === "/" && !hasAccount && !isStandalone();
}

function SignedOut() {
  const { pathname } = useLocation();
  const { account } = useAccount();
  if (showsLanding(pathname, !!account)) {
    return (
      <Suspense fallback={<div className="min-h-svh bg-bg" />}>
        <Landing />
      </Suspense>
    );
  }
  return <AuthScreen />;
}

export default function App() {
  const { account } = useAccount();
  const signedIn = !!account?.verified;
  const { pathname } = useLocation();

  // Launch splash: the mark draws itself on every launch. It covers the app
  // (fixed, z-9999) while it boots underneath, so there is never a white flash.
  // The landing page has its own opening and a visitor from a link should not wait.
  const [splash, setSplash] = useState(() => !showsLanding(pathname, !!account));

  // No MotionConfig here: Motion is only used inside the two lazy chunks, and
  // each wraps itself in one (see Landing and SignedInApp), so the first
  // download doesn't carry Motion.
  return (
    <>
      {splash && <FakundiaeSplash onDone={() => setSplash(false)} />}
      <Routes>
        {/* Open to everyone: legal pages and the pages the emailed links land on. */}
        <Route path="/terms" element={<PublicPage><Terms /></PublicPage>} />
        <Route path="/privacy" element={<PublicPage><Privacy /></PublicPage>} />
        <Route path="/reset" element={<PublicPage><ResetPassword /></PublicPage>} />
        <Route path="/confirm" element={<PublicPage><ConfirmEmail /></PublicPage>} />
        <Route
          path="*"
          element={
            signedIn ? (
              <Suspense fallback={<div className="min-h-svh bg-bg" />}>
                <SignedInApp />
              </Suspense>
            ) : (
              <SignedOut />
            )
          }
        />
      </Routes>
    </>
  );
}
