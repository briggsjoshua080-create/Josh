export interface GradeBand {
  letter: string;
  min: number;
  max: number;
}

// One letter family per rubric tier (see scoreBand): D and F are "needs
// fundamental work" (<50), C is "developing" (50–69), B is "solid" (70–84), A is
// "compelling" (85–94) and A+ is "exceptional" (95+). Within a tier the letters
// split it evenly, so the grade never contradicts the word the coach used.
// F stays reserved for a genuinely poor session (<30).
export const GRADE_BANDS: GradeBand[] = [
  { letter: "F", min: 0, max: 29 },
  { letter: "D-", min: 30, max: 39 },
  { letter: "D", min: 40, max: 44 },
  { letter: "D+", min: 45, max: 49 },
  { letter: "C-", min: 50, max: 56 },
  { letter: "C", min: 57, max: 63 },
  { letter: "C+", min: 64, max: 69 },
  { letter: "B-", min: 70, max: 74 },
  { letter: "B", min: 75, max: 79 },
  { letter: "B+", min: 80, max: 84 },
  { letter: "A-", min: 85, max: 89 },
  { letter: "A", min: 90, max: 94 },
  { letter: "A+", min: 95, max: 100 },
];

export function letterGrade(score: number): string {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const band = GRADE_BANDS.find((b) => clamped >= b.min && clamped <= b.max);
  return band ? band.letter : "F";
}
