import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import { Spinner } from "@/components/Spinner";
import { useSlow } from "@/lib/useSlow";
import { signOut, useAccount } from "@/lib/account";
import { syncNow } from "@/lib/accountSync";
import { accountErrorKey } from "@/lib/accountErrors";
import type { StringKey } from "@/lib/strings";
import { Button } from "./Button";
import { ConfirmDialog } from "./ConfirmDialog";

/**
 * Settings → Account: who is logged in, whether the progress is saved, and
 * how to log out. Logging in itself happens on the log-in screen that guards
 * the whole app (see screens/AuthScreen.tsx), so this only exists for someone
 * who already is.
 */
/** The "saving" line gets a turning sign only when the sync runs past two seconds. */
function SyncSpinner() {
  const slow = useSlow(true);
  return slow ? <Spinner /> : null;
}

export function AccountSection() {
  const { t } = useI18n();
  const { account, sync } = useAccount();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<StringKey | null>(null);
  const [confirmingOut, setConfirmingOut] = useState(false);

  if (!account) return null;

  async function doSignOut() {
    setBusy(true);
    setError(null);
    try {
      await signOut();
      // The device is back to first-launch state; reload so every screen agrees.
      window.location.replace("/");
    } catch (err) {
      setBusy(false);
      setConfirmingOut(false);
      setError(accountErrorKey(err));
    }
  }

  const status: StringKey =
    sync === "syncing" ? "accountSyncing" : sync === "error" ? "accountSyncError" : "accountSynced";

  return (
    <section className="mt-xl">
      <h2 className="label-caps">{t("accountTitle")}</h2>
      <p className="mt-sm break-all text-base text-ink">{t("accountSignedInAs", { email: account.email })}</p>
      <p
        role="status"
        className={`mt-xs flex max-w-prose items-center gap-sm text-sm leading-24 ${sync === "error" ? "text-bad" : "text-muted"}`}
      >
        {sync === "syncing" && <SyncSpinner />}
        {t(status)}
      </p>
      {error && (
        <p role="alert" className="mt-sm max-w-prose rounded-(--radius-control) bg-bad/10 px-md py-ms text-sm text-bad">
          {t(error)}
        </p>
      )}
      <div className="mt-md flex flex-wrap gap-sm">
        {sync === "error" && (
          <Button variant="ghost" onClick={() => void syncNow()}>
            {t("retry")}
          </Button>
        )}
        <Button variant="ghost" onClick={() => setConfirmingOut(true)}>
          {t("accountSignOut")}
        </Button>
      </div>
      <ConfirmDialog
        open={confirmingOut}
        title={t("accountSignOutTitle")}
        confirmLabel={busy ? t("accountSignOutWorking") : t("accountSignOut")}
        cancelLabel={t("resetConfirmCancel")}
        busy={busy}
        onCancel={() => setConfirmingOut(false)}
        onConfirm={doSignOut}
      >
        <p>{t("accountSignOutBody")}</p>
      </ConfirmDialog>
    </section>
  );
}
