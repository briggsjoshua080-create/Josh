import { useState, type FormEvent } from "react";
import { useI18n } from "@/lib/i18n";
import { AccountError, signIn, signOut, syncNow, useAccount } from "@/lib/account";
import type { StringKey } from "@/lib/strings";
import { Button } from "./Button";
import { ConfirmDialog } from "./ConfirmDialog";

/** What each server/network error tells the person, and what to do about it. */
const ERRORS: Record<string, StringKey> = {
  bad_email: "accountErrBadEmail",
  bad_password: "accountErrBadPassword",
  wrong_password: "accountErrWrongPassword",
  too_many_attempts: "accountErrTooMany",
  offline: "accountErrOffline",
  unsynced: "accountSignOutUnsynced",
};

function errorKey(err: unknown): StringKey {
  return (err instanceof AccountError && ERRORS[err.code]) || "accountErrServer";
}

/** Settings → Account: sign in with email + password, or see sync status and sign out. */
export function AccountSection() {
  const { t } = useI18n();
  const { account, sync } = useAccount();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<StringKey | null>(null);
  const [created, setCreated] = useState(false);
  const [confirmingOut, setConfirmingOut] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    // Checked here too so a short password gets a clear message without a round trip.
    if (password.length < 8) {
      setError("accountErrBadPassword");
      return;
    }
    setBusy(true);
    try {
      const out = await signIn(email, password);
      setCreated(out.created);
      setPassword("");
    } catch (err) {
      setError(errorKey(err));
    } finally {
      setBusy(false);
    }
  }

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
      setError(errorKey(err));
    }
  }

  if (account) {
    const status: StringKey =
      sync === "syncing" ? "accountSyncing" : sync === "error" ? "accountSyncError" : created ? "accountCreated" : "accountSynced";
    return (
      <section className="mt-8">
        <h2 className="label-caps">{t("accountTitle")}</h2>
        <p className="mt-3 text-base text-ink break-all">{t("accountSignedInAs", { email: account.email })}</p>
        <p
          role="status"
          className={`mt-1 max-w-prose text-sm leading-relaxed ${sync === "error" ? "text-bad" : "text-muted"}`}
        >
          {t(status)}
        </p>
        {error && (
          <p role="alert" className="mt-3 max-w-prose rounded-(--radius-control) bg-bad/10 px-4 py-3 text-sm text-bad">
            {t(error)}
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-3">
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

  return (
    <section className="mt-8">
      <h2 className="label-caps">{t("accountTitle")}</h2>
      <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted">{t("accountPitch")}</p>
      <form onSubmit={submit} className="mt-4 flex max-w-md flex-col gap-4" noValidate>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">{t("accountEmail")}</span>
          <input
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="box-control h-11 px-4 text-base"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">{t("accountPassword")}</span>
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-describedby="account-password-hint"
            className="box-control h-11 px-4 text-base"
          />
          <span id="account-password-hint" className="text-sm text-muted">
            {t("accountPasswordHint")}
          </span>
        </label>
        {error && (
          <p role="alert" className="rounded-(--radius-control) bg-bad/10 px-4 py-3 text-sm text-bad">
            {t(error)}
          </p>
        )}
        <Button type="submit" variant="patina" disabled={busy || !email || !password} className="self-start">
          {busy ? t("accountSigningIn") : t("accountSignIn")}
        </Button>
      </form>
    </section>
  );
}
