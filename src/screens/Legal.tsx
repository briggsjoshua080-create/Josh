import { useEffect } from "react";
import { Navigate } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import { LEGAL_PAGES, LEGAL_PATHS } from "@/legal/pages";
import { formatUpdated, resolveDoc } from "@/legal/facts";
import type { LegalPageId } from "@/legal/types";

function LegalPageView({ id }: { id: LegalPageId }) {
  const { lang, t } = useI18n();
  const doc = resolveDoc(LEGAL_PAGES[id][lang], lang);

  useEffect(() => {
    document.title = `${doc.title} — Fakundiae`;
  }, [doc.title]);

  return (
    <article className="hyphens-auto break-words">
      <h1 className="text-3xl font-semibold text-ink">{doc.title}</h1>
      <p className="mt-xs text-base text-muted">{t("legalUpdated", { date: formatUpdated(lang) })}</p>
      {doc.sections.map((s) => (
        <section key={s.heading} className="mt-xl">
          <h2 className="label-caps">{s.heading}</h2>
          {s.paragraphs?.map((p, i) => (
            <p key={i} className="mt-sm max-w-prose text-base text-ink">
              {p}
            </p>
          ))}
          {s.items && (
            <ul className="mt-sm flex max-w-prose flex-col gap-sm text-base text-ink">
              {s.items.map((item, i) => (
                <li key={i}>
                  {item}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </article>
  );
}

export const Imprint = () => <LegalPageView id="imprint" />;
export const Privacy = () => <LegalPageView id="privacy" />;
export const Cookies = () => <LegalPageView id="cookies" />;
export const Terms = () => <LegalPageView id="terms" />;

/** An old placeholder address (/terms, /privacy) sends the visitor to the real page. */
export function LegalRedirect({ to }: { to: string }) {
  return <Navigate to={to} replace />;
}

export { LEGAL_PATHS };
