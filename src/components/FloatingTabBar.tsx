import { useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { NavLink } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { Icon } from "./Icon";
import { tick } from "@/lib/haptics";
import { TAB_RESET_EVENT } from "@/lib/useTabReset";

export interface TabItem {
  to: string;
  icon: string;
  label: string;
  /** A small dot on the tab: something is waiting there. Never a count. */
  dot?: boolean;
  dotLabel?: string;
}

const GLIDE = "280ms cubic-bezier(0.16, 1, 0.3, 1)";

/**
 * The phone's tab bar, a frosted-glass pill floating just above the bottom edge (WhatsApp-style).
 * Tapping a tab gives a light haptic tick; tapping the active tab scrolls to
 * the top, and tapping again (already at the top) resets the screen.
 */
export function FloatingTabBar({
  items,
  pathname,
  hidden,
  label,
}: {
  items: TabItem[];
  pathname: string;
  hidden: boolean;
  label: string;
}) {
  const reduced = useReducedMotion();
  // Focus inside the bar (keyboard, screen reader): it must never slide away.
  const [held, setHeld] = useState(false);
  const away = hidden && !held;

  function onTab(e: MouseEvent, to: string) {
    tick();
    if (pathname !== to) return;
    e.preventDefault();
    if (window.scrollY > 8) window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    else window.dispatchEvent(new CustomEvent(TAB_RESET_EVENT, { detail: to }));
  }

  // Mounted on <body>, outside the page's flex/min-height layout, and slid by
  // this plain wrapper rather than by the blurred pill: iOS Safari left a
  // transformed backdrop-filter element stranded mid-screen when it came back
  // on scroll-up, while the toolbar was resizing the viewport.
  return createPortal(
    <div
      className={`tabbar-dock pointer-events-none fixed inset-x-0 bottom-0 flex justify-center px-md pb-float lg:hidden ${away ? "tabbar-away" : ""}`}
      style={{ zIndex: "var(--z-nav)" }}
    >
      <nav
        aria-label={label}
        inert={away}
        onFocus={() => setHeld(true)}
        onBlur={() => setHeld(false)}
        className={`pointer-events-auto relative flex w-full max-w-(--container-sm) gap-xs rounded-full border border-ink/10 bg-bg/40 p-xs shadow-lg backdrop-blur-xl backdrop-saturate-150`}
      >
        <PillMarker pathname={pathname} />
        {items.map((it) => (
          <NavLink
            key={it.to}
            to={it.to}
            end={it.to === "/"}
            data-nav={it.to}
            onClick={(e) => onTab(e, it.to)}
            className={({ isActive }) =>
              `relative z-10 flex h-cta min-w-0 flex-1 flex-col items-center justify-center gap-xs rounded-full text-xs font-medium transition-colors duration-150 ` +
              (isActive ? (it.to === "/progress" ? "text-patina-light" : "text-gold") : "text-muted")
            }
          >
            {({ isActive }) => (
              <>
                <motion.span
                  initial={false}
                  whileTap={{ scale: 0.88 }}
                  animate={isActive ? { scale: [1, 1.14, 1] } : { scale: 1 }}
                  transition={{ duration: 0.25 }}
                >
                  <span className="relative block">
                    <Icon name={it.icon} size={24} />
                    {it.dot && (
                      <span aria-hidden="true" className="absolute -right-xs top-0 size-dot rounded-full bg-gold" />
                    )}
                  </span>
                </motion.span>
                <span className="max-w-full truncate">{it.label}</span>
                {it.dot && <span className="sr-only">{it.dotLabel}</span>}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>,
    document.body,
  );
}

/**
 * The capsule behind the active tab. Positioned from offsets inside the bar,
 * not a shared-layout animation: those measure in page coordinates and flew
 * in from off-screen once the page had scrolled (see the old NavMarker).
 */
function PillMarker({ pathname }: { pathname: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  useLayoutEffect(() => {
    const bar = ref.current?.parentElement;
    if (!bar) return;
    const place = () => {
      const link = bar.querySelector<HTMLElement>(`[data-nav="${CSS.escape(pathname)}"]`);
      setBox(
        link ? { x: link.offsetLeft, y: link.offsetTop, w: link.offsetWidth, h: link.offsetHeight } : null,
      );
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(bar);
    return () => ro.disconnect();
  }, [pathname]);

  return (
    <span
      ref={ref}
      aria-hidden="true"
      data-tab-marker=""
      className={`pointer-events-none absolute left-0 top-0 rounded-full ${pathname === "/progress" ? "bg-patina/25" : "bg-ink/10"}`}
      style={{
        width: box?.w,
        height: box?.h,
        opacity: box ? 1 : 0,
        willChange: "transform",
        transform: `translate3d(${box?.x ?? 0}px, ${box?.y ?? 0}px, 0)`,
        transition: `transform ${GLIDE}, width ${GLIDE}, background-color ${GLIDE}, opacity 150ms ease-out`,
      }}
    />
  );
}
