import { useSyncExternalStore } from "react";

/**
 * The OS "reduce motion" setting, without Motion. The launch splash and the
 * mark render before any lazy chunk has loaded, and Motion is ~40 KB gzip:
 * reading the media query directly keeps it out of the first download.
 * Same answer as Motion's useReducedMotion (which reads this same query).
 */
const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(cb: () => void): () => void {
  const mq = window.matchMedia?.(QUERY);
  mq?.addEventListener("change", cb);
  return () => mq?.removeEventListener("change", cb);
}

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(QUERY).matches ?? false,
    () => false,
  );
}
