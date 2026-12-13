import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "@fontsource-variable/instrument-sans";
import "@fontsource-variable/newsreader";
import "@fontsource-variable/newsreader/wght-italic.css";
// Logotype face for the launch wordmark only (see --font-logotype in theme.css).
import "@fontsource-variable/bodoni-moda";
import "./styles/theme.css";
import App from "./App";
import { LanguageProvider } from "./lib/i18n";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { watchForAppUpdates } from "./lib/appUpdate";
import { repairTypedSessions } from "./lib/db";
import { startAccountSync } from "./lib/account";
import { captureInstallPrompt } from "./lib/platform";

// Before render: a new service worker can claim the page at any moment, and the
// listener has to be in place to notice.
watchForAppUpdates();

// Typed takes analysed before they could be scored were saved with 0 XP.
// Cheap and idempotent; a failure only means the repair waits for next launch.
void repairTypedSessions().catch((err) => console.warn("repairTypedSessions failed", err));

// Signed-in devices sync with the account on launch and after every change.
startAccountSync();

// Chrome offers its install dialog once, often before the landing page renders.
captureInstallPrompt();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* Outside the providers: a throw inside one of them is exactly the case
        that used to blank the page. */}
    <ErrorBoundary>
      <BrowserRouter>
        <LanguageProvider>
          <App />
        </LanguageProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
);
