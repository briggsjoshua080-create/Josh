import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import { openPortal, usePro } from "@/lib/pro";
import { Button } from "@/components/Button";
import type { StringKey } from "@/lib/strings";

/** Settings: what plan this account is on, and the way to Pro or to managing it. Hidden until Stripe is set up. */
export function ProSection() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const pro = usePro();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!pro.known || !pro.enabled) return null;

  const date = (ms: number | null) =>
    ms ? new Date(ms).toLocaleDateString(lang === "de" ? "de-DE" : "en-GB", { day: "numeric", month: "long", year: "numeric" }) : "";

  let status: StringKey = "proSettingsFree";
  let when = "";
  if (pro.pro) {
    if (pro.status === "past_due") status = "proStatusPastDue";
    else if (pro.cancelAtPeriodEnd) [status, when] = ["proStatusEnding", date(pro.periodEnd)];
    else if (pro.status === "trialing") [status, when] = ["proStatusTrial", date(pro.trialEnd ?? pro.periodEnd)];
    else [status, when] = ["proStatusActive", date(pro.periodEnd)];
  }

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

  return (
    <section className="mt-xl">
      <h2 className="label-caps">{t("proSettingsTitle")}</h2>
      <p className="mt-sm max-w-prose text-sm leading-24 text-muted">{t(status, { date: when })}</p>
      {failed && (
        <p role="alert" className="mt-sm rounded-(--radius-control) bg-bad/10 px-md py-ms text-sm text-bad">
          {t("proManageFailed")}
        </p>
      )}
      {pro.pro ? (
        <Button variant="ghost" className="mt-sm" loading={busy} onClick={manage}>
          {t("proManage")}
        </Button>
      ) : (
        <Button variant="patina" className="mt-sm" onClick={() => navigate("/pro")}>
          {t("proGet")}
        </Button>
      )}
    </section>
  );
}
