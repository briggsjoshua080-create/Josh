import type { HTMLAttributes } from "react";

/**
 * A screen section. It used to snap the page and scroll itself into view on
 * any tap in dead space; both moved the page under the user's finger, so it
 * is a plain <section> now. The class only sets scroll-margin (theme.css).
 */
export function SnapSection({ children, className = "", ...rest }: HTMLAttributes<HTMLElement>) {
  return (
    <section className={`snap-section ${className}`} {...rest}>
      {children}
    </section>
  );
}
