/**
 * Picking up a new deploy on the first open, not the second.
 *
 * The service worker is built with `registerType: "autoUpdate"`, so a new
 * worker calls `skipWaiting()` and `clientsClaim()` and takes over the open
 * page immediately. What it does NOT do is re-render that page: the HTML, JS
 * and CSS already on screen came from the previous precache. So without this,
 * a returning user sees the old version on the open where the update lands and
 * the new one only on the open after that — which makes "is the app up to
 * date?" impossible for them to answer.
 *
 * Reloading is safe here specifically because the build is a single bundle with
 * no dynamic imports: there are no stale chunks for the old page to request
 * against a new precache.
 *
 * The one thing a reload must never do is interrupt a recording. Transcripts
 * live only in memory until the session is saved, and there is no draft
 * recovery, so a refresh mid-take destroys work the user cannot get back.
 */

let listening = false;
let holdsUnsavedWork = false;
let reloadPending = false;
/**
 * A paid coach analysis is in flight. Not unsaved work (the take is stored),
 * so it doesn't hide the tab bar, but a reload would kill the request and the
 * reloaded screen would pay for a second one.
 */
let holdsNetworkWork = false;

/** Tell the updater a coach request is running; a pending reload waits for it. */
export function setHoldsNetworkWork(holds: boolean): void {
  holdsNetworkWork = holds;
  if (!holds && reloadPending && !holdsUnsavedWork) reload();
}

/**
 * Tell the updater whether the screen is holding work that a reload would
 * destroy. Called by the recording screen for every phase that owns an
 * unsaved take.
 */
export function setHoldsUnsavedWork(holds: boolean): void {
  if (holdsUnsavedWork !== holds) {
    holdsUnsavedWork = holds;
    unsavedListeners.forEach((fn) => fn());
  }
  if (!holds && reloadPending && !holdsNetworkWork) reload();
}

/**
 * The same flag, readable from React (useSyncExternalStore): the app shell
 * hides the tab bar and guards its links while a take exists only in memory,
 * because a stray tap there used to discard the recording without a word.
 */
const unsavedListeners = new Set<() => void>();
export function subscribeUnsavedWork(fn: () => void): () => void {
  unsavedListeners.add(fn);
  return () => unsavedListeners.delete(fn);
}
export function getHoldsUnsavedWork(): boolean {
  return holdsUnsavedWork;
}

function reload(): void {
  reloadPending = false;
  window.location.reload();
}

/** Install the update listener. Idempotent — StrictMode mounts effects twice. */
export function watchForAppUpdates(): void {
  if (listening || typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  listening = true;

  // A page with no controller is a first-ever visit: the worker installing and
  // claiming it is not an update, and what's on screen is already current.
  // Reloading there would be a spurious refresh on someone's first run.
  //
  // This tracks the CURRENT state rather than the state at startup, because a
  // tab opened on the first-ever visit and left open is still a live tab: the
  // claim that follows install is its first controller (no reload), and a
  // deploy hours later is a genuine second controller (reload).
  let hasController = Boolean(navigator.serviceWorker.controller);

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hasController) {
      hasController = true;
      return;
    }
    if (holdsUnsavedWork || holdsNetworkWork) {
      reloadPending = true;
      return;
    }
    reload();
  });
}
