/**
 * The spacing scale as numbers, for the few places that cannot use a class:
 * canvas charts and inline styles. Mirrors src/styles/spacing.css — the
 * spacing-scale test fails if the two ever disagree.
 */
export const space = {
  xs: 4,
  sm: 8,
  ms: 12,
  md: 16,
  lg: 24,
  xl: 32,
  "2xl": 48,
  "3xl": 64,
} as const;

/** Minimum hit area: iOS 44pt and Android 48dp. */
export const TAP = 48;
