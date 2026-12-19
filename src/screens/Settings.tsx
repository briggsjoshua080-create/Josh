import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { isStoragePersisted, resetAllData } from "@/lib/db";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/Button";
import { AccountSection } from "@/components/AccountSection";
import { ProSection } from "@/components/ProSection";
import { LegalLinks } from "@/components/LegalLinks";
import { AccountError, deleteAccountData, useAccount } from "@/lib/account";
import type { Lang } from "@/lib/types";
import type { StringKey } from "@/lib/strings";

/** Everything the reset wipes, spelled out in the confirmation dialog. */
const RESET_ITEMS: StringKey[] = [
  "resetItemXp",
  "resetItemStreak",
  "resetItemHistory",
  "resetItemRecordings",
  "resetItemSettings",
];

export function Settings() {
  const { t, lang, setLang } = useI18n();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resetFailed, setResetFailed] = useState(false);
  const [resetBlockedPro, setResetBlockedPro] = useState(false);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const { account } = useAccount();
  const resetItems: StringKey[] = account ? ["resetItemAccount", ...RESET_ITEMS] : RESET_ITEMS;

  useEffect(() => {
    let alive = true;
    isStoragePersisted().then((p) => alive && setPersisted(p));
    return () => {
      alive = false;
    };
  }, []);

  async function reset() {
    setBusy(true);
    setResetFailed(false);
    setResetBlockedPro(false);
    try {
      // Signed in: delete the account's copy first, or the next sign-in would
      // bring everything back after a dialog that promised it was gone.
      if (account) await deleteAccountData();
      await resetAllData();
      // Hard reload only on success: the app boots on empty stores, i.e.
      // first-launch state.
      window.location.replace("/");
    } catch (err) {
      // Reloading here would show the user a "fresh" app with their data still
      // on disk, right after a dialog promising the wipe was permanent. The
      // usual cause is another tab holding the database open.
      console.error("Settings: reset failed", err);
      setBusy(false);
      // A running Pro subscription has to be ended first, or it would keep being charged.
      if (err instanceof AccountError && err.code === "subscription_active") {
        setConfirming(false);
        setResetBlockedPro(true);
      }
      else setResetFailed(true);
    }
  }

  return (
    <div className="pt-md lg:pt-0">
      <h1 className="text-2xl font-semibold text-ink">{t("settingsTitle")}</h1>

      <AccountSection />

      <ProSection />

      {/* Language */}
      <section className="mt-xl">
        <h2 className="label-caps">{t("settingsLanguage")}</h2>
        {/* aria-pressed buttons, not role="radio": a radiogroup owes the user
            arrow-key navigation over a single tab stop, which these never had.
            Tabbing to each button and pressing it is the behaviour that is
            actually implemented here. */}
        <div className="mt-sm flex box p-xs" role="group" aria-label={t("settingsLanguage")}>
          {(["en", "de"] as Lang[]).map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={lang === l}
              onClick={() => setLang(l)}
              className={`min-h-tap flex-1 rounded-(--radius-control) px-md text-sm font-medium transition-colors duration-150 ${
                lang === l ? "bg-surface-2 text-ink" : "text-muted hover:text-ink"
              }`}
            >
              {l === "en" ? "English" : "Deutsch"}
            </button>
          ))}
        </div>
      </section>

      {/* Storage — whether this device holds the only copy is worth stating. */}
      {(account || persisted !== null) && (
        <section className="mt-xl">
          <h2 className="label-caps">{t("storageTitle")}</h2>
          <p className="mt-sm max-w-prose text-sm leading-24 text-muted">
            {account ? t("storageSynced") : persisted ? t("storagePersisted") : t("storageBestEffort")}
          </p>
        </section>
      )}

      {/* Privacy — what leaves the device, stated plainly. */}
      <section className="mt-xl">
        <h2 className="label-caps">{t("settingsPrivacyTitle")}</h2>
        <p className="mt-sm max-w-prose text-sm leading-24 text-muted">{t("settingsPrivacyBody")}</p>
        <div className="mt-sm text-sm text-muted">
          <LegalLinks align="start" className="underline underline-offset-4 hover:text-ink" />
        </div>
      </section>

      {/* Data */}
      <section className="mt-xl">
        <h2 className="label-caps">{t("settingsDataTitle")}</h2>
        <div className="mt-sm box p-md">
          <h3 className="text-base font-medium text-ink">{t("resetDataTitle")}</h3>
          <p className="mt-sm text-sm leading-24 text-muted">{account ? t("resetDataDescAccount") : t("resetDataDesc")}</p>
          {resetBlockedPro && (
            <p role="alert" className="mt-sm rounded-(--radius-control) bg-bad/10 px-md py-ms text-sm text-bad">
              {t("resetBlockedPro")}
            </p>
          )}
          {resetFailed && (
            <p role="alert" className="mt-sm rounded-(--radius-control) bg-bad/10 px-md py-ms text-sm text-bad">
              {t("resetFailed")}
            </p>
          )}
          <Button
            variant="ghost"
            className="mt-md border-bad/60 text-bad hover:bg-bad/10 active:bg-bad/15"
            onClick={() => setConfirming(true)}
          >
            {t("resetDataButton")}
          </Button>
        </div>
      </section>

      <ConfirmDialog
        open={confirming}
        title={t("resetConfirmTitle")}
        confirmLabel={busy ? t("resetWorking") : t("resetConfirmYes")}
        cancelLabel={t("resetConfirmCancel")}
        busy={busy}
        onCancel={() => setConfirming(false)}
        onConfirm={reset}
      >
        <p className="font-medium text-ink">{t("resetConfirmBody")}</p>
        <ul className="mt-sm flex list-disc flex-col gap-xs pl-md">
          {resetItems.map((key) => (
            <li key={key}>{t(key)}</li>
          ))}
        </ul>
      </ConfirmDialog>
    </div>
  );
}
