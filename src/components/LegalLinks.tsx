import { Link } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import { LEGAL_PATHS } from "@/legal/pages";
import type { StringKey } from "@/lib/strings";
import type { LegalPageId } from "@/legal/types";

const LINKS: [LegalPageId, StringKey][] = [
  ["imprint", "legalImprint"],
  ["privacy", "legalPrivacy"],
  ["cookies", "legalCookies"],
  ["terms", "legalTerms"],
];

/** The four legal links, wrapping on a narrow phone. Used wherever the pages must be one tap away. */
export function LegalLinks({ className = "", align = "center" }: { className?: string; align?: "start" | "center" }) {
  const { t } = useI18n();
  return (
    <nav aria-label={t("legalNav")} className={`flex flex-wrap gap-x-md ${align === "center" ? "justify-center" : "justify-start"}`}>
      {LINKS.map(([id, key]) => (
        <Link key={id} to={LEGAL_PATHS[id]} className={`inline-flex min-h-tap items-center ${className}`}>
          {t(key)}
        </Link>
      ))}
    </nav>
  );
}
