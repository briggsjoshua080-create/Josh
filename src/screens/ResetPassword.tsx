import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import { appHref } from "@/lib/appBase";
import { markEntry } from "@/lib/appEntry";
import { resetPassword } from "@/lib/account";
import { accountErrorKey } from "@/lib/accountErrors";
import { Button, buttonClass } from "@/components/Button";
import { PasswordField } from "@/components/PasswordField";
import type { StringKey } from "@/lib/strings";

/** Where the "Choose a new password" button in the reset email lands. */
export function ResetPassword() {
  const { t, lang } = useI18n();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<StringKey | null>(null);
  const [done, setDone] = useState<"in" | "other" | null>(null);

  // The emailed link is a way in: "Open the app" below must not bounce.
  useEffect(markEntry, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      setError("accountErrBadPassword");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const out = await resetPassword(token, password, lang);
      setDone(out.signedIn ? "in" : "other");
      setPassword("");
    } catch (err) {
      setError(accountErrorKey(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pt-md lg:pt-0">
      <h1 className="text-2xl font-semibold text-ink">{t("resetPageTitle")}</h1>

      {done ? (
        <>
          <p role="status" className="mt-sm max-w-prose text-base leading-28 text-ink">
            {t(done === "in" ? "resetPageDone" : "resetPageDoneOther")}
          </p>
          {/* These pages open on the website (emailed links); the app is at /app. */}
          <a href={appHref()} className={`${buttonClass("patina")} mt-md`}>
            {t("goToApp")}
          </a>
        </>
      ) : !token ? (
        <p role="alert" className="mt-sm max-w-prose text-base leading-28 text-ink">
          {t("resetPageNoLink")}
        </p>
      ) : (
        <>
          <p className="mt-xs max-w-prose text-sm text-muted">{t("resetPageSub")}</p>
          <form onSubmit={submit} className="mt-md flex max-w-(--container-md) flex-col gap-md" noValidate>
            <PasswordField
              id="reset-password"
              label="resetPageNew"
              value={password}
              onChange={setPassword}
              visible={showPassword}
              onToggle={() => setShowPassword((v) => !v)}
              autoComplete="new-password"
              autoFocus
              describedBy="reset-password-hint"
            />
            <p id="reset-password-hint" className="-mt-sm text-sm text-muted">
              {t("resetPageHint")}
            </p>
            {error && (
              <p role="alert" className="rounded-(--radius-control) bg-bad/10 px-md py-ms text-sm text-bad">
                {t(error)}
              </p>
            )}
            <Button type="submit" variant="patina" loading={busy} disabled={!password} className="self-start">
              {busy ? t("resetPageSaving") : t("resetPageSave")}
            </Button>
          </form>
        </>
      )}
    </div>
  );
}
