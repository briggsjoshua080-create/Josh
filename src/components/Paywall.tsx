import { useState } from "react";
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

  async function choose(interval: Interval) {
    if (busy) return;
    setBusy(interval);
    setError(null);
    try {
      await startCheckout(interval, lang);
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

      <div className="mt-xl flex max-w-(--container-sm) flex-col gap-sm">
        <Button variant="patina" size="lg" loading={busy === "year"} disabled={busy !== null} onClick={() => choose("year")}>
          {t("paywallYearly")}
          <span className="font-normal opacity-80">· {t("paywallYearlyNote")}</span>
        </Button>
        <Button variant="ghost" size="lg" loading={busy === "month"} disabled={busy !== null} onClick={() => choose("month")}>
          {t("paywallMonthly")}
        </Button>
      </div>

      {error && (
        <p role="alert" className="mt-md max-w-prose rounded-(--radius-control) bg-bad/10 px-md py-ms text-sm text-bad">
          {t(error)}
        </p>
      )}
      <p className="mt-md max-w-prose text-sm leading-24 text-muted">{t(trial ? "paywallTrial" : "paywallNoTrial")}</p>
    </div>
  );
}

/** A tab that belongs to Pro: the real screen for Pro, the offer for everyone else. */
export function ProOnly({ children }: { children: React.ReactNode }) {
  const { pro } = usePlan();
  return pro ? <>{children}</> : <Paywall />;
}
