import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import { Icon } from "./Icon";
import { LegalLinks } from "./LegalLinks";

/**
 * Pages that must open without being logged in (terms, privacy, and the pages
 * the emailed links land on). They sit outside the app shell, so there is no
 * tab bar to wander into the app with.
 */
export function PublicPage({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  return (
    <main className="mx-auto min-h-dvh max-w-(--container-md) px-edge pb-safe pt-safe">
      <Link to="/" className="-ml-sm inline-flex min-h-tap items-center gap-xs px-sm text-sm text-muted hover:text-ink">
        <Icon name="back" size={20} />
        {t("legalBack")}
      </Link>
      <div className="mt-md">{children}</div>
      <footer className="mt-2xl">
        <LegalLinks align="start" className="text-sm text-muted hover:text-ink" />
      </footer>
    </main>
  );
}
