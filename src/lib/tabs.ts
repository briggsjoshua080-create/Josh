/** The four tab routes, left to right — the order of the bar and of swipe navigation. */
export const TAB_ORDER = ["/", "/scenarios", "/library", "/progress"];

export function isTabPath(pathname: string): boolean {
  return TAB_ORDER.includes(pathname);
}

/** +1 when moving to a later tab, -1 to an earlier one, 0 when either end is not a tab. */
export function slideDirection(from: string, to: string): number {
  const a = TAB_ORDER.indexOf(from);
  const b = TAB_ORDER.indexOf(to);
  return a !== -1 && b !== -1 ? Math.sign(b - a) : 0;
}
