export type ScoreBand = "excellent" | "good" | "fair" | "weak";

/**
 * The coach's own rubric (server/coach.ts): below 50 needs fundamental work,
 * 50–69 developing, 70–84 solid, 85+ compelling or better. The colour and the
 * letter grade (lib/grade.ts) both follow these edges, so a score never wears
 * a colour or letter that contradicts the word the coach used for it.
 */
export function scoreBand(score: number): ScoreBand {
  if (score >= 85) return "excellent";
  if (score >= 70) return "good";
  if (score >= 50) return "fair";
  return "weak";
}

export function scoreColorVar(score: number): string {
  return `var(--score-${scoreBand(score)})`;
}
