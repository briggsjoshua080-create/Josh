import { useState, type FormEvent } from "react";
import { useI18n } from "@/lib/i18n";
import {
  AccountError,
  forgotPassword,
  refreshVerification,
  resendConfirmation,
  signIn,
  signOut,
  syncNow,
  useAccount,
} from "@/lib/account";
import type { StringKey } from "@/lib/strings";
import { Button } from "./Button";
import { ConfirmDialog } from "./ConfirmDialog";

/** What each server/network error tells the person, and what to do about it. */
export const ACCOUNT_ERRORS: Record<string, StringKey> = {
  bad_email: "accountErrBadEmail",
  bad_password: "accountErrBadPassword",
  wrong_password: "accountErrWrongPassword",
  too_many_attempts: "accountErrTooMany",
  too_many_emails: "accountErrTooManyMails",
  bad_token: "accountErrBadLink",
  mail_failed: "accountMailFailed",
  offline: "accountErrOffline",
  unsynced: "accountSignOutUnsynced",
};

export function accountErrorKey(err: unknown): StringKey {
  return (err instanceof AccountError && ACCOUNT_ERRORS[err.code]) || "accountErrServer";
}

const INPUT = "box-control h-11 px-4 text-base";

function ErrorLine({ error }: { error: StringKey | null }) {
  const { t } = useI18n();
  if (!error) return null;
  return (
    <p role="alert" className="max-w-prose rounded-(--radius-control) bg-bad/10 px-4 py-3 text-sm text-bad">
      {t(error)}
    </p>
  );
}

/** Settings → Account: sign in, recover a password, confirm an email, or see sync status. */
export function AccountSection() {
  const { t, lang } = useI18n();
  const { account, sync } = useAccount();
  const [mode, setMode] = useState<"signin" | "forgot">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<StringKey | null>(null);
  const [note, setNote] = useState<StringKey | null>(null);
  const [created, setCreated] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);
  const [confirmingOut, setConfirmingOut] = useState(false);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      await work();
    } catch (err) {
      setError(accountErrorKey(err));
    } finally {
      setBusy(false);
    }
  }

  function submitSignIn(e: FormEvent) {
    e.preventDefault();
    // Checked here too so a short password gets a clear message without a round trip.
    if (password.length < 8) {
      setError("accountErrBadPassword");
      return;
    }
    void run(async () => {
      const out = await signIn(email, password, lang);
      setCreated(out.created);
      setPassword("");
      if (out.created && !out.mailSent && !out.verified) setError("accountMailFailed");
    });
  }

  function submitForgot(e: FormEvent) {
    e.preventDefault();
    void run(async () => {
      await forgotPassword(email, lang);
      setForgotSent(true);
    });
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
      setError(accountErrorKey(err));
    }
  }

  /* ————— Signed in, email not confirmed yet ————— */
  if (account && !account.verified) {
    return (
      <section className="mt-8">
        <h2 className="label-caps">{t("accountTitle")}</h2>
        <h3 className="mt-3 text-base font-medium text-ink">{t("accountUnverifiedTitle")}</h3>
        <p className="mt-1 max-w-prose text-sm leading-relaxed text-muted">
          {t("accountUnverifiedBody", { email: account.email })}
        </p>
        {note && (
          <p role="status" className="mt-3 max-w-prose text-sm text-muted">
            {t(note)}
          </p>
        )}
        <div className="mt-3">
          <ErrorLine error={error} />
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button
            variant="patina"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                if (!(await refreshVerification())) setNote("accountNotYet");
              })
            }
          >
            {t("accountConfirmedCheck")}
          </Button>
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await resendConfirmation(lang);
                setNote("accountResent");
              })
            }
          >
            {t("accountResend")}
          </Button>
          <Button variant="ghost" disabled={busy} onClick={() => void run(() => signOut())}>
            {t("accountOtherEmail")}
          </Button>
        </div>
      </section>
    );
  }

  /* ————— Signed in and confirmed ————— */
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
        <div className="mt-3">
          <ErrorLine error={error} />
        </div>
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

  /* ————— Forgot password ————— */
  if (mode === "forgot") {
    return (
      <section className="mt-8">
        <h2 className="label-caps">{t("accountTitle")}</h2>
        {forgotSent ? (
          <>
            <p role="status" className="mt-3 max-w-prose text-sm leading-relaxed text-ink">
              {t("accountForgotSent", { email: email.trim() })}
            </p>
            <Button
              variant="ghost"
              className="mt-4"
              onClick={() => {
                setMode("signin");
                setForgotSent(false);
              }}
            >
              {t("accountBackToSignIn")}
            </Button>
          </>
        ) : (
          <>
            <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted">{t("accountForgotIntro")}</p>
            <form onSubmit={submitForgot} className="mt-4 flex max-w-md flex-col gap-4" noValidate>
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
                  className={INPUT}
                />
              </label>
              <ErrorLine error={error} />
              <div className="flex flex-wrap gap-3">
                <Button type="submit" variant="patina" disabled={busy || !email}>
                  {busy ? t("accountForgotSending") : t("accountForgotSend")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => {
                    setMode("signin");
                    setError(null);
                  }}
                >
                  {t("accountBackToSignIn")}
                </Button>
              </div>
            </form>
          </>
        )}
      </section>
    );
  }

  /* ————— Signed out ————— */
  return (
    <section className="mt-8">
      <h2 className="label-caps">{t("accountTitle")}</h2>
      <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted">{t("accountPitch")}</p>
      <form onSubmit={submitSignIn} className="mt-4 flex max-w-md flex-col gap-4" noValidate>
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
            className={INPUT}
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
            className={INPUT}
          />
          <span id="account-password-hint" className="text-sm text-muted">
            {t("accountPasswordHint")}
          </span>
        </label>
        <ErrorLine error={error} />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <Button type="submit" variant="patina" disabled={busy || !email || !password}>
            {busy ? t("accountSigningIn") : t("accountSignIn")}
          </Button>
          <button
            type="button"
            onClick={() => {
              setMode("forgot");
              setError(null);
            }}
            className="min-h-11 text-sm text-muted underline underline-offset-4 hover:text-ink"
          >
            {t("accountForgot")}
          </button>
        </div>
      </form>
    </section>
  );
}
