import { Link } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import { CANCEL_PATH, LEGAL_PATHS, WITHDRAW_PATH } from "@/legal/pages";
import { PRO_ENABLED } from "@/lib/plan";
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
      {PRO_ENABLED && (
        <>
          <Link to={CANCEL_PATH} className={`inline-flex min-h-tap items-center ${className}`}>
            {t("legalCancel")}
          </Link>
          <Link to={WITHDRAW_PATH} className={`inline-flex min-h-tap items-center ${className}`}>
            {t("legalWithdraw")}
          </Link>
        </>
      )}
    </nav>
  );
}
