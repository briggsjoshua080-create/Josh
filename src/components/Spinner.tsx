import { useSlow } from "@/lib/useSlow";

/**
 * The one loading sign: a quarter-arc turning on a faint ring, in the colour
 * of the surrounding text. Decorative on its own (the words next to it, or the
 * parent's aria-busy, carry the meaning). Under reduced motion the global kill
 * switch in theme.css stops the turning and leaves the arc standing, which
 * still reads as "working".
 */
export function Spinner({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      className={`spinner shrink-0 ${className}`}
    >
      <circle cx="12" cy="12" r="9" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" />
    </svg>
  );
}

/**
 * A loading line for a wait that is not on a button. Silent for the first two
 * seconds, then the spinner and its label fade in. Announced politely once.
 */
export function SlowLoader({
  active = true,
  label,
  className = "",
}: {
  active?: boolean;
  label: string;
  className?: string;
}) {
  const slow = useSlow(active);
  if (!slow) return null;
  return (
    <p role="status" className={`flex items-center justify-center gap-sm text-xs text-muted ${className}`}>
      <Spinner />
      {label}
    </p>
  );
}
