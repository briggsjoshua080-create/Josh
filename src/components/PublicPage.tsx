import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import { Icon } from "./Icon";

/**
 * Pages that must open without being logged in (terms, privacy, and the pages
 * the emailed links land on). They sit outside the app shell, so there is no
 * tab bar to wander into the app with.
 */
export function PublicPage({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  return (
    <main className="mx-auto min-h-dvh max-w-md px-5 pb-12 pt-[calc(env(safe-area-inset-top)+8px)]">
      <Link to="/" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-muted hover:text-ink">
        <Icon name="back" size={18} />
        {t("legalBack")}
      </Link>
      <div className="mt-4">{children}</div>
    </main>
  );
}
