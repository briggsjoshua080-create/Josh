import { Activity, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { isTabPath, slideDirection } from "@/lib/tabs";

export interface KeptTab {
  path: string;
  element: ReactNode;
}

/**
 * The four tab screens. Each is built the first time it is visited and then
 * kept alive — hidden, with its effects paused — instead of unmounted, so a
 * tab comes back exactly as it was left: scroll position, search text,
 * filters, deck position. React's <Activity> re-runs a tab's effects when it
 * becomes visible again, so screens that load from IndexedDB refresh their
 * data without flashing a skeleton.
 *
 * The page itself scrolls (window), which hiding a tab does not preserve, so
 * the offset of each tab is remembered here and restored.
 */
export function KeepAliveTabs({ tabs }: { tabs: KeptTab[] }) {
  const { pathname } = useLocation();
  const onTab = isTabPath(pathname);
  const [built, setBuilt] = useState<string[]>([]);
  // Which way the incoming tab slides from; set while rendering so the first frame is right.
  const [nav, setNav] = useState({ path: pathname, dir: 0 });
  const scroll = useRef(new Map<string, number>());
  const active = useRef<string | null>(null);

  if (onTab && !built.includes(pathname)) setBuilt([...built, pathname]);
  if (nav.path !== pathname) setNav({ path: pathname, dir: slideDirection(nav.path, pathname) });

  useEffect(() => {
    const save = () => {
      if (active.current) scroll.current.set(active.current, window.scrollY);
    };
    window.addEventListener("scroll", save, { passive: true });
    return () => window.removeEventListener("scroll", save);
  }, []);

  // After the swap and before paint: put the tab back where it was. Leaving a
  // tab for Session/Feedback/Settings stops the saving (those start at the top).
  useLayoutEffect(() => {
    active.current = onTab ? pathname : null;
    if (onTab) window.scrollTo({ top: scroll.current.get(pathname) ?? 0, left: 0, behavior: "instant" });
  }, [pathname, onTab]);

  return (
    <>
      {tabs
        .filter((t) => built.includes(t.path))
        .map((t) => (
          <Activity key={t.path} mode={onTab && t.path === pathname ? "visible" : "hidden"}>
            <div className="tab-pane" data-dir={nav.dir} style={{ "--dir": nav.dir } as CSSProperties}>
              {t.element}
            </div>
          </Activity>
        ))}
    </>
  );
}
