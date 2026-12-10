import { useRef, type TouchEvent } from "react";

/** A horizontal swipe must travel this far and stay flatter than 1:1.4. */
const MIN_PX = 56;
const AXIS_RATIO = 1.4;
/** The phone's own back/forward gesture owns the screen edges: never start there. */
const EDGE_PX = 24;
/** Things that use horizontal drags themselves, or take text input. */
const OPT_OUT = "canvas, input, textarea, select, [data-no-swipe]";

/** True when the touch began inside something that scrolls sideways on its own (chip rows, carousels). */
function insideHorizontalScroller(start: Element, stop: HTMLElement): boolean {
  for (let node: Element | null = start; node && node !== stop; node = node.parentElement) {
    if (node.scrollWidth > node.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(node).overflowX)) return true;
  }
  return false;
}

/**
 * One-finger horizontal swipe on a container. `dir` is +1 when the finger
 * moved right, -1 when it moved left. Spread the result onto the element.
 * Never fires from the screen edges, charts, inputs, sideways scrollers or
 * anything marked data-no-swipe, so it cannot fight those gestures.
 */
export function useSwipe(enabled: boolean, onSwipe: (dir: 1 | -1) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart(e: TouchEvent<HTMLElement>) {
      start.current = null;
      if (!enabled || e.touches.length !== 1) return;
      const { clientX: x, clientY: y } = e.touches[0];
      if (x < EDGE_PX || x > window.innerWidth - EDGE_PX) return;
      const el = e.target as Element;
      if (el.closest(OPT_OUT) || insideHorizontalScroller(el, e.currentTarget)) return;
      start.current = { x, y };
    },
    onTouchEnd(e: TouchEvent<HTMLElement>) {
      const s = start.current;
      start.current = null;
      if (!s) return;
      const dx = e.changedTouches[0].clientX - s.x;
      const dy = e.changedTouches[0].clientY - s.y;
      if (Math.abs(dx) < MIN_PX || Math.abs(dx) < Math.abs(dy) * AXIS_RATIO) return;
      onSwipe(dx > 0 ? 1 : -1);
    },
  };
}
