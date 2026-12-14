import { Fragment, useEffect } from "react";
import { Navigate } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import { LEGAL_PAGES, LEGAL_PATHS } from "@/legal/pages";
import { PLACEHOLDER_PATTERN, fillFacts, formatUpdated } from "@/legal/facts";
import type { LegalPageId } from "@/legal/types";

/**
 * Text with its open placeholders marked, so a missing fact can never pass for
 * finished copy. Once facts.ts is filled in, nothing is marked.
 */
function Marked({ text }: { text: string }) {
  const parts = text.split(new RegExp(`(${PLACEHOLDER_PATTERN.source})`, "g"));
  return (
    <>
      {parts.map((part, i) =>
        new RegExp(`^${PLACEHOLDER_PATTERN.source}$`).test(part) ? (
          <mark key={i} className="rounded-(--radius-control) bg-bad/10 px-xs text-bad">
            {part}
          </mark>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

function LegalPageView({ id }: { id: LegalPageId }) {
  const { lang, t } = useI18n();
  const doc = LEGAL_PAGES[id][lang];

  useEffect(() => {
    document.title = `${doc.title} — Fakundiae`;
  }, [doc.title]);

  return (
    <article>
      <h1 className="text-2xl font-semibold text-ink">{doc.title}</h1>
      <p className="mt-xs text-sm text-muted">{t("legalUpdated", { date: formatUpdated(lang) })}</p>
      {doc.sections.map((s) => (
        <section key={s.heading} className="mt-xl">
          <h2 className="label-caps">{s.heading}</h2>
          {s.paragraphs?.map((p, i) => (
            <p key={i} className="mt-sm max-w-prose text-base leading-28 text-ink">
              <Marked text={fillFacts(p, lang)} />
            </p>
          ))}
          {s.items && (
            <ul className="mt-sm flex max-w-prose flex-col gap-sm text-base leading-28 text-ink">
              {s.items.map((item, i) => (
                <li key={i}>
                  <Marked text={fillFacts(item, lang)} />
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
