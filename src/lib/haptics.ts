/**
 * Light tick for a tab change. Works on Android Chrome and installed Android
 * apps; iOS has no web haptics API, so there it is silently a no-op.
 */
export function tick(ms = 8): void {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(ms);
}
