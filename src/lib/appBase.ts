/**
 * The site and the app share one domain: fakundiae.com is the website (the
 * landing page, the legal pages and the pages emailed links open), and
 * fakundiae.com/app is the app itself (sign-in and everything after it).
 *
 * The app runs with this as the router's basename, so inside it every link
 * and navigate() keeps its short path ("/settings" is /app/settings). Moving
 * between the website and the app is a full page load (see siteHref/appHref).
 */
export const APP_BASE = "/app";

/** Whether this address belongs to the app rather than the website. */
export function isAppPath(pathname: string): boolean {
  return pathname === APP_BASE || pathname.startsWith(APP_BASE + "/");
}

/** The address of an app screen, for links from the website: appHref("/signin") is "/app/signin". */
export function appHref(path = "/"): string {
  return path === "/" ? APP_BASE : APP_BASE + path;
}
