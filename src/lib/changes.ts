/**
 * A tiny "local data changed" signal. db.ts fires it after every write the
 * user makes; the account sync (lib/accountSync.ts) listens and uploads. Kept in
 * its own module so db.ts doesn't import the sync code that imports db.ts.
 */
const listeners = new Set<() => void>();

export function onLocalChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notifyLocalChange(): void {
  for (const fn of listeners) {
    try {
      fn();
    } catch (err) {
      console.warn("local change listener failed", err);
    }
  }
}

/**
 * Unticked insights. Unticking deletes the tip row, which would leave nothing
 * for another device to learn from — so the moment of the untick is kept here
 * and synced, and the later of tick/untick wins everywhere.
 */
const TIP_REMOVALS_KEY = "fakundiae.tipRemovals";

export function tipRemovals(): Record<string, { dateISO: string; at: number }> {
  try {
    return JSON.parse(localStorage.getItem(TIP_REMOVALS_KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

export function recordTipRemoval(id: string, dateISO: string, at = Date.now()): void {
  try {
    const all = tipRemovals();
    all[id] = { dateISO, at };
    localStorage.setItem(TIP_REMOVALS_KEY, JSON.stringify(all));
  } catch {
    /* storage blocked — the untick just won't reach other devices */
  }
}
