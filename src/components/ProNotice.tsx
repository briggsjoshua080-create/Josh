import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import { AccountError } from "@/lib/account";
import { refreshPro, startCheckout, usePro, type PlanId } from "@/lib/pro";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Link } from "react-router-dom";
import { LEGAL_PATHS } from "@/legal/pages";
import type { StringKey } from "@/lib/strings";

const PLANS: { id: PlanId; name: StringKey; price: StringKey; note?: StringKey }[] = [
  { id: "yearly", name: "proPlanYearly", price: "proPriceYearly", note: "proYearlySaves" },
  { id: "monthly", name: "proPlanMonthly", price: "proPriceMonthly" },
];

/**
 * What a free account sees where a Pro screen would be: what is locked, what
 * Pro costs, one button. The payment itself happens on Stripe's page.
 */
export function ProNotice({ what }: { what?: StringKey }) {
  const { t, lang } = useI18n();
  const { canTrial } = usePro();
  const [plan, setPlan] = useState<PlanId>("yearly");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<StringKey | null>(null);

  async function buy() {
    setBusy(true);
    setError(null);
    try {
      await startCheckout(plan, lang);
      // The browser is leaving for Stripe; keep the button busy until it does.
    } catch (err) {
      setBusy(false);
      const code = err instanceof AccountError ? err.code : "";
      if (code === "already_pro") void refreshPro();
      setError(code === "already_pro" ? "proAlready" : code === "offline" ? "accountErrOffline" : "proCheckoutFailed");
    }
  }

  return (
    <div className="pt-md lg:pt-0">
      <h1 className="flex items-center gap-sm text-2xl font-semibold text-ink">
        <Icon name="lock" size={20} className="shrink-0 text-gold/70" />
        {what ? t("proLocked", { what: t(what) }) : "Fakundiae Pro"}
      </h1>
      <p className="mt-sm max-w-prose text-base leading-24 text-muted">{t("proLead")}</p>
      <p className="mt-sm max-w-prose text-sm leading-24 text-muted">{t("proStaysFree")}</p>

      <div className="mt-xl grid grid-cols-2 gap-sm" role="group" aria-label={t("proPlanGroup")}>
        {PLANS.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={plan === p.id}
            onClick={() => setPlan(p.id)}
            className={`flex min-h-tap flex-col items-start rounded-(--radius-control) border p-md text-left transition-colors duration-150 ${
              plan === p.id ? "border-patina bg-surface-2" : "border-line hover:bg-surface"
            }`}
          >
            <span className="text-sm text-muted">{t(p.name)}</span>
            <span className="mt-xs text-lg font-medium text-ink">{t(p.price)}</span>
            {p.note && <span className="mt-xs text-xs text-muted">{t(p.note)}</span>}
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="mt-md rounded-(--radius-control) bg-bad/10 px-md py-ms text-sm text-bad">
          {t(error)}
        </p>
      )}

      <Button variant="patina" size="lg" className="mt-md w-full" loading={busy} onClick={buy}>
        {canTrial ? t("proStartTrial") : t("proGet")}
      </Button>
      <p className="mt-sm text-center text-sm text-muted">{canTrial ? t("proFineTrial") : t("proFine")}</p>
      <div className="text-center text-sm text-muted">
        <Link to={LEGAL_PATHS.terms} className="inline-flex min-h-tap items-center underline underline-offset-4 hover:text-ink">
          {t("legalTerms")}
        </Link>
      </div>
    </div>
  );
}
