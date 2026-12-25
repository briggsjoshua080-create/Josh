import { useState } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import { Button, buttonClass } from "@/components/Button";
import { CANCEL_PATH } from "@/legal/pages";
import { openPortal, PRO_ENABLED, usePlan } from "@/lib/plan";
import type { StringKey } from "@/lib/strings";

/** Settings → Plan: what the person has, and the way to change or cancel it. */
export function PlanSection() {
  const { t, lang } = useI18n();
  const { plan, pro } = usePlan();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!PRO_ENABLED) return null;

  async function manage() {
    setBusy(true);
    setFailed(false);
    try {
      await openPortal();
    } catch {
      setBusy(false);
      setFailed(true);
    }
  }

  const date = (sec: number | null) =>
    sec
      ? new Date(sec * 1000).toLocaleDateString(lang === "de" ? "de-DE" : "en-GB", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      : "";

  let line: StringKey = "planFree";
  let vars: Record<string, string> = {};
  if (plan?.pro) {
    if (plan.status === "past_due") line = "planPastDue";
    // A cancelled trial must not say it will be charged.
    else if (plan.status === "trialing") [line, vars] = [plan.cancelAtPeriodEnd ? "planTrialEnding" : "planTrial", { date: date(plan.trialEnd) }];
    else if (plan.cancelAtPeriodEnd) [line, vars] = ["planEnding", { date: date(plan.periodEnd) }];
    else {
      line = plan.interval === "year" ? "planActiveYear" : plan.interval === "month" ? "planActiveMonth" : "planActive";
      vars = { date: date(plan.periodEnd) };
    }
  }

  return (
    <section className="mt-xl">
      <h2 className="label-caps">{t("planTitle")}</h2>
      <p className={`mt-sm max-w-prose text-sm leading-24 ${line === "planPastDue" ? "text-bad" : "text-muted"}`}>
        {t(line, vars)}
      </p>
      {failed && (
        <p role="alert" className="mt-sm text-sm text-bad">
          {t("planManageFailed")}
        </p>
      )}
      {pro ? (
        <div className="mt-md flex flex-wrap gap-sm">
          <Button variant="ghost" loading={busy} onClick={manage}>
            {t("planManage")}
          </Button>
          {/* The cancel button belongs beside the plan, not only among the legal links (§ 312k BGB). */}
          <Link to={CANCEL_PATH} className={buttonClass("ghost")}>
            {t("legalCancel")}
          </Link>
        </div>
      ) : (
        <Link
          to="/pro"
          className="mt-md inline-flex min-h-tap items-center rounded-(--radius-control) border border-line px-md text-base font-medium text-ink hover:bg-surface"
        >
          {t("planSeePro")}
        </Link>
      )}
    </section>
  );
}
