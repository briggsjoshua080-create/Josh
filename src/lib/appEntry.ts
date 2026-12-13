/**
 * The app is reached through the website. A visit to the landing page (or an
 * emailed link) leaves a marker in this tab; /app without one goes back to the
 * landing page. Installed apps and signed-in devices always get in.
 *
 * This is a front door, not a lock: the app is static files, so anyone who
 * wants to can set the marker themselves. What protects an account is its
 * password, not this.
 */
const KEY = "fakundiae.fromSite";

/** Records that this tab came through the website. */
export function markEntry(): void {
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {
    /* storage blocked: the visitor has to enter from the landing page again */
  }
}

export function cameThroughSite(): boolean {
  try {
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

/** Whether this visit may see the app instead of being sent to the landing page. */
export function mayEnterApp(opts: { signedIn: boolean; installed: boolean }): boolean {
  return opts.signedIn || opts.installed || cameThroughSite();
}
