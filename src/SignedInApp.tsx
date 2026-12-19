import { Routes, Route, Navigate } from "react-router-dom";
import { MotionConfig } from "motion/react";
import { AppShell } from "./components/AppShell";
import { KeepAliveTabs, type KeptTab } from "./components/KeepAliveTabs";
import { Today } from "./screens/Today";
import { Scenarios } from "./screens/Scenarios";
import { Library } from "./screens/Library";
import { Session } from "./screens/Session";
import { Feedback } from "./screens/Feedback";
import { Progress } from "./screens/Progress";
import { Settings } from "./screens/Settings";
import { ProNotice } from "./components/ProNotice";
import { repairTypedSessions } from "./lib/db";
import { usePro, useProSync } from "./lib/pro";
import type { StringKey } from "./lib/strings";
import type { ReactNode } from "react";
import { registerStrings } from "./lib/i18n";
import { appStrings } from "./lib/strings-app";

// The app's copy isn't in the first download (see strings.ts); add it before
// anything here renders.
registerStrings(appStrings);

// Typed takes analysed before they could be scored were saved with 0 XP.
// Cheap and idempotent; a failure only means the repair waits for next launch.
// Runs once, when this chunk loads, so the signed-out pages never pull in db.ts.
void repairTypedSessions().catch((err) => console.warn("repairTypedSessions failed", err));

/**
 * A Pro screen: its content for Pro (and while Pro isn't set up), the notice
 * for a free account. The locked screen isn't mounted at all, so a free
 * account doesn't load it either.
 */
function ProOnly({ what, children }: { what: StringKey; children: ReactNode }) {
  const { locked } = usePro();
  return locked ? <ProNotice what={what} /> : <>{children}</>;
}

/** Tab screens stay alive between visits (see KeepAliveTabs). */
const TABS: KeptTab[] = [
  { path: "/", element: <Today /> },
  { path: "/scenarios", element: <ProOnly what="proWhatScenarios"><Scenarios /></ProOnly> },
  { path: "/library", element: <ProOnly what="proWhatLibrary"><Library /></ProOnly> },
  { path: "/progress", element: <Progress /> },
];

/** The app itself. Only rendered for someone who is logged in with a confirmed email. */
export default function SignedInApp() {
  useProSync();
  return (
    <MotionConfig reducedMotion="user">
      <AppShell>
        <KeepAliveTabs tabs={TABS} />
        <Routes>
          <Route path="/session" element={<Session />} />
          <Route path="/feedback/:id" element={<Feedback />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/pro" element={<ProNotice what="proWhatChallenge" />} />
          {/* Signing in from /signin lands here: go to the app. */}
          <Route path="/signin" element={<Navigate to="/" replace />} />
          {/* The tabs render above; nothing more to show for them here. */}
          <Route path="*" element={null} />
        </Routes>
      </AppShell>
    </MotionConfig>
  );
}
