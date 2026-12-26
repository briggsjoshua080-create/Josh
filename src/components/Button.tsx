import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Spinner } from "@/components/Spinner";
import { useSlow } from "@/lib/useSlow";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "gold" | "patina" | "ghost" | "danger";
  size?: "md" | "lg";
  /** Work is running. Blocks a second press; after two seconds a spinner appears. */
  loading?: boolean;
  children: ReactNode;
}

const BASE =
  "inline-flex items-center justify-center gap-sm rounded-(--radius-control) font-medium select-none " +
  "transition-[background-color,border-color,color,opacity] duration-150 " +
  "disabled:opacity-40 disabled:pointer-events-none";

// Ink is vellum, not `text-white`: DESIGN.md allows raw colour values only in
// tokens.css (plus the manifest and theme-color meta tag).
const VARIANTS: Record<string, string> = {
  primary:
    "bg-primary text-vellum hover:bg-primary-bright active:bg-primary-deep",
  gold: "bg-accent text-accent-ink hover:brightness-105 active:brightness-95",
  // The one key action on a screen. Pressed steps down to patina-dark, which
  // carries vellum text; patina itself only clears 4.5:1 with obsidian ink.
  patina:
    "bg-patina text-accent-ink hover:brightness-105 active:bg-patina-dark active:text-vellum",
  ghost:
    "bg-transparent text-ink border border-line hover:bg-surface active:bg-surface-2",
  danger: "bg-bad text-vellum hover:brightness-110 active:brightness-90",
};

// min-h, not h: DESIGN.md's containment rule, and German labels run 20-35%
// longer than English — a fixed 44px box makes a wrapped label spill instead of
// growing. Padding keeps the single-line height identical to before.
const SIZES: Record<string, string> = {
  md: "min-h-tap py-ms px-md text-base",
  lg: "min-h-cta py-ms px-lg text-base",
};

/**
 * The button look as a class string, for a router <Link> that navigates.
 * Wrapping <Button> in <Link> nested a button inside a link: invalid HTML,
 * two tab stops and a doubled screen-reader announcement for one control.
 */
export function buttonClass(variant: NonNullable<ButtonProps["variant"]> = "primary", size: NonNullable<ButtonProps["size"]> = "md"): string {
  return `${BASE} ${VARIANTS[variant]} ${SIZES[size]}`;
}

export function Button({ variant = "primary", size = "md", loading = false, className = "", children, disabled, ...rest }: ButtonProps) {
  const slow = useSlow(loading);
  return (
    <button
      className={`${buttonClass(variant, size)} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {slow && <Spinner />}
      {children}
    </button>
  );
}
