import { useI18n } from "@/lib/i18n";
import type { StringKey } from "@/lib/strings";

interface LegalPageProps {
  title: StringKey;
  sections: [heading: StringKey, body: StringKey][];
}

/** A short legal page. The wording is a placeholder until the full text is written. */
function LegalPage({ title, sections }: LegalPageProps) {
  const { t } = useI18n();
  return (
    <article>
      <h1 className="text-2xl font-semibold text-ink">{t(title)}</h1>
      <p className="mt-1 max-w-prose text-sm text-muted">{t("legalShortVersion")}</p>
      {sections.map(([heading, body]) => (
        <section key={heading} className="mt-8">
          <h2 className="label-caps">{t(heading)}</h2>
          <p className="mt-3 max-w-prose text-base leading-relaxed text-ink">{t(body)}</p>
        </section>
      ))}
    </article>
  );
}

export function Terms() {
  return (
    <LegalPage
      title="termsTitle"
      sections={[
        ["termsRisk", "termsRiskBody"],
        ["termsDev", "termsDevBody"],
        ["termsCoach", "termsCoachBody"],
        ["termsFair", "termsFairBody"],
      ]}
    />
  );
}

export function Privacy() {
  return (
    <LegalPage
      title="privacyTitle"
      sections={[
        ["privacyStored", "privacyStoredBody"],
        ["privacyShared", "privacySharedBody"],
        ["privacyDelete", "privacyDeleteBody"],
      ]}
    />
  );
}
