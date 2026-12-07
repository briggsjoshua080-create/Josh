import { useState } from "react";
import { Routes, Route } from "react-router-dom";
import { MotionConfig } from "motion/react";
import { AppShell } from "./components/AppShell";
import FakundiaeSplash from "./components/FakundiaeSplash";
import { Today } from "./screens/Today";
import { Scenarios } from "./screens/Scenarios";
import { Library } from "./screens/Library";
import { Session } from "./screens/Session";
import { Feedback } from "./screens/Feedback";
import { Progress } from "./screens/Progress";
import { Settings } from "./screens/Settings";
import { ResetPassword } from "./screens/ResetPassword";
import { ConfirmEmail } from "./screens/ConfirmEmail";

export default function App() {
  // Launch splash: the mark draws itself on every launch. It covers the app
  // (fixed, z-9999) while it boots underneath, so there is never a white flash.
  const [splash, setSplash] = useState(true);

  return (
    <MotionConfig reducedMotion="user">
      {splash && <FakundiaeSplash onDone={() => setSplash(false)} />}
      <AppShell>
        <Routes>
          <Route path="/" element={<Today />} />
          <Route path="/scenarios" element={<Scenarios />} />
          <Route path="/library" element={<Library />} />
          <Route path="/session" element={<Session />} />
          <Route path="/feedback/:id" element={<Feedback />} />
          <Route path="/progress" element={<Progress />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/reset" element={<ResetPassword />} />
          <Route path="/confirm" element={<ConfirmEmail />} />
        </Routes>
      </AppShell>
    </MotionConfig>
  );
}
