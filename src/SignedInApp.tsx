import { Routes, Route, Navigate } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { KeepAliveTabs, type KeptTab } from "./components/KeepAliveTabs";
import { Today } from "./screens/Today";
import { Scenarios } from "./screens/Scenarios";
import { Library } from "./screens/Library";
import { Session } from "./screens/Session";
import { Feedback } from "./screens/Feedback";
import { Progress } from "./screens/Progress";
import { Settings } from "./screens/Settings";

/** Tab screens stay alive between visits (see KeepAliveTabs). */
const TABS: KeptTab[] = [
  { path: "/", element: <Today /> },
  { path: "/scenarios", element: <Scenarios /> },
  { path: "/library", element: <Library /> },
  { path: "/progress", element: <Progress /> },
];

/** The app itself. Only rendered for someone who is logged in with a confirmed email. */
export default function SignedInApp() {
  return (
    <AppShell>
      <KeepAliveTabs tabs={TABS} />
      <Routes>
        <Route path="/session" element={<Session />} />
        <Route path="/feedback/:id" element={<Feedback />} />
        <Route path="/settings" element={<Settings />} />
        {/* Signing in from /signin lands here: go to the app. */}
        <Route path="/signin" element={<Navigate to="/" replace />} />
        {/* The tabs render above; nothing more to show for them here. */}
        <Route path="*" element={null} />
      </Routes>
    </AppShell>
  );
}
