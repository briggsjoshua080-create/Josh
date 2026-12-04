import type { Lang } from "./types";

/**
 * "Impromptu — What's the most useless invention?" → "What's the most useless
 * invention?". Every daily challenge in the first weeks starts with the same
 * category word, so in a truncated history row all of them looked identical.
 * Only a short leading label before an em dash is dropped.
 */
export function historyTitle(title: string): string {
  const m = /^([^—]{1,24}) — (.+)$/.exec(title);
  return m ? m[2] : title;
}

/**
 * yyyy-mm-dd → "Today" / "Yesterday" / "Thu, 4 Dec" (and the year only when it
 * is not this one). Parsed as a local date: `new Date("2026-12-04")` is UTC
 * midnight and lands on the previous day west of Greenwich.
 */
export function friendlyDate(
  dateISO: string,
  lang: Lang,
  words: { today: string; yesterday: string },
  now: Date = new Date(),
): string {
  const [y, m, d] = dateISO.split("-").map(Number);
  if (!y || !m || !d) return dateISO;
  const date = new Date(y, m - 1, d);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((startOfToday.getTime() - date.getTime()) / 86_400_000);
  if (days === 0) return words.today;
  if (days === 1) return words.yesterday;
  return new Intl.DateTimeFormat(lang === "de" ? "de-DE" : "en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(y !== now.getFullYear() ? { year: "numeric" } : {}),
  }).format(date);
}
