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
import { startAccountSync } from "./lib/account";
import { captureInstallPrompt } from "./lib/platform";
import { APP_BASE, isAppPath } from "./lib/appBase";

// Before render: a new service worker can claim the page at any moment, and the
// listener has to be in place to notice.
watchForAppUpdates();

// Signed-in devices sync with the account on launch and after every change.
// The sync code (and the lesson data it needs) loads only for them; a
// signed-out visitor on the landing page downloads none of it.
startAccountSync();

// Chrome offers its install dialog once, often before the landing page renders.
captureInstallPrompt();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* Outside the providers: a throw inside one of them is exactly the case
        that used to blank the page. */}
    <ErrorBoundary>
      {/* /app/... is the app, everything else the website (see lib/appBase). */}
      <BrowserRouter basename={isAppPath(window.location.pathname) ? APP_BASE : undefined}>
        <LanguageProvider>
          <App />
        </LanguageProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
);
