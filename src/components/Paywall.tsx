import { useState } from "react";
import { Link } from "react-router-dom";
import { LEGAL_PATHS } from "@/legal/pages";
import { useI18n } from "@/lib/i18n";
import { Icon } from "@/components/Icon";
import { Button } from "@/components/Button";
import { Spinner } from "@/components/Spinner";
import { PlanError, refreshPlan, startCheckout, usePlan, type Interval } from "@/lib/plan";
import type { StringKey } from "@/lib/strings";

const PERKS: StringKey[] = ["paywallPerkLibrary", "paywallPerkFeedback", "paywallPerkSwap"];

/**
 * What Pro adds and how to get it. One screen for every locked place (the two
 * locked tabs, the swap button, the extended feedback), so the offer reads the
 * same wherever someone meets it. Payment itself happens on Stripe's page.
 */
export function Paywall() {
  const { t, lang } = useI18n();
  const { plan, loading } = usePlan();
  const [busy, setBusy] = useState<Interval | null>(null);
  const [error, setError] = useState<StringKey | null>(null);

  const [consent, setConsent] = useState(false);
  /** The chosen plan while the order summary is open. */
  const [order, setOrder] = useState<Interval | null>(null);

  async function choose(interval: Interval) {
    if (busy) return;
    if (!consent) return setError("paywallConsentMissing");
    setBusy(interval);
    setError(null);
    try {
      await startCheckout(interval, lang, consent);
      // The browser is on its way to Stripe; leave the button busy until it goes.
    } catch (err) {
      setBusy(null);
      const code = err instanceof PlanError ? err.code : "";
      if (code === "already_pro") {
        // Paid in another tab or on another device: the screen unlocks itself.
        void refreshPlan();
        return;
      }
      setError(
        code === "offline" ? "accountErrOffline" : code === "billing_unavailable" ? "paywallUnavailable" : "paywallError",
      );
    }
  }

  if (loading && !plan) {
    return (
      <p role="status" className="flex items-center gap-sm pt-md text-sm text-muted">
        <Spinner />
        {t("paywallChecking")}
      </p>
    );
  }

  const trial = plan?.trialAvailable !== false;

  return (
    <div className="pt-md lg:pt-0">
      <h1 className="text-2xl font-semibold text-ink">Fakundiae Pro</h1>
      <ul className="mt-md flex max-w-prose flex-col gap-sm">
        {PERKS.map((key) => (
          <li key={key} className="flex items-start gap-sm text-base leading-24 text-ink/90">
            <Icon name="check" size={20} className="mt-xs shrink-0 text-patina" />
            {t(key)}
          </li>
        ))}
      </ul>

      {order ? (
        <>
          <h2 className="label-caps mt-xl">{t("orderTitle")}</h2>
          <p className="mt-sm max-w-prose text-base leading-24 text-ink">{t(order === "year" ? "orderPriceYear" : "orderPriceMonth")}</p>
          <p className="mt-sm max-w-prose text-sm leading-24 text-muted">{t(trial ? "paywallTrial" : "paywallNoTrial")}</p>
          <label className="mt-md flex max-w-(--container-sm) cursor-pointer items-start gap-ms text-sm leading-24 text-ink">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => {
                setConsent(e.target.checked);
                setError(null);
              }}
              className="mt-xs h-lg w-lg shrink-0 accent-patina"
            />
            <span>{t("paywallConsent")}</span>
          </label>
          <Link to={LEGAL_PATHS.terms} className="ml-2xl inline-flex min-h-tap items-center text-sm text-muted underline underline-offset-4 hover:text-ink">
            {t("paywallTerms")}
          </Link>
          {error && (
            <p role="alert" className="mb-sm max-w-(--container-sm) rounded-(--radius-control) bg-bad/10 px-md py-ms text-sm text-bad">
              {t(error)}
            </p>
          )}
          <div className="mt-sm flex max-w-(--container-sm) flex-col gap-sm">
            <Button variant="patina" size="lg" loading={busy !== null} onClick={() => choose(order)}>
              {t("orderSubmit")}
            </Button>
            <Button
              variant="ghost"
              size="lg"
              disabled={busy !== null}
              onClick={() => {
                setOrder(null);
                setError(null);
              }}
            >
              {t("orderBack")}
            </Button>
          </div>
          <p className="mt-sm max-w-prose text-sm leading-24 text-muted">{t("orderNext")}</p>
        </>
      ) : (
        <>
          <p className="mt-xl max-w-prose text-sm leading-24 text-muted">{t(trial ? "paywallTrial" : "paywallNoTrial")}</p>
          <div className="mt-md flex max-w-(--container-sm) flex-col gap-sm">
            <Button variant="patina" size="lg" onClick={() => setOrder("year")}>
              {t("paywallYearly")}
              <span className="font-normal opacity-80">· {t("paywallYearlyNote")}</span>
            </Button>
            <Button variant="ghost" size="lg" onClick={() => setOrder("month")}>
              {t("paywallMonthly")}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

/** A tab that belongs to Pro: the real screen for Pro, the offer for everyone else. */
export function ProOnly({ children }: { children: React.ReactNode }) {
  const { pro } = usePlan();
  return pro ? <>{children}</> : <Paywall />;
}
