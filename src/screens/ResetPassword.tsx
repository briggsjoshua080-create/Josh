import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import { resetPassword } from "@/lib/account";
import { accountErrorKey } from "@/components/AccountSection";
import { Button, buttonClass } from "@/components/Button";
import type { StringKey } from "@/lib/strings";

/** Where the "Choose a new password" button in the reset email lands. */
export function ResetPassword() {
  const { t, lang } = useI18n();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<StringKey | null>(null);
  const [done, setDone] = useState<"in" | "other" | null>(null);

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
    <div className="pt-2 lg:pt-0">
      <h1 className="text-2xl font-semibold text-ink">{t("resetPageTitle")}</h1>

      {done ? (
        <>
          <p role="status" className="mt-3 max-w-prose text-base leading-relaxed text-ink">
            {t(done === "in" ? "resetPageDone" : "resetPageDoneOther")}
          </p>
          <Link to={done === "in" ? "/" : "/settings"} className={`${buttonClass("patina")} mt-6`}>
            {t(done === "in" ? "goToToday" : "goToSettings")}
          </Link>
        </>
      ) : !token ? (
        <>
          <p role="alert" className="mt-3 max-w-prose text-base leading-relaxed text-ink">
            {t("resetPageNoLink")}
          </p>
          <Link to="/settings" className={`${buttonClass("ghost")} mt-6`}>
            {t("goToSettings")}
          </Link>
        </>
      ) : (
        <>
          <p className="mt-1 max-w-prose text-sm text-muted">{t("resetPageSub")}</p>
          <form onSubmit={submit} className="mt-6 flex max-w-md flex-col gap-4" noValidate>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-ink">{t("resetPageNew")}</span>
              <input
                type="password"
                name="new-password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-describedby="reset-password-hint"
                className="box-control h-11 px-4 text-base"
              />
              <span id="reset-password-hint" className="text-sm text-muted">
                {t("resetPageHint")}
              </span>
            </label>
            {error && (
              <p role="alert" className="rounded-(--radius-control) bg-bad/10 px-4 py-3 text-sm text-bad">
                {t(error)}
              </p>
            )}
            <Button type="submit" variant="patina" disabled={busy || !password} className="self-start">
              {busy ? t("resetPageSaving") : t("resetPageSave")}
            </Button>
          </form>
        </>
      )}
    </div>
  );
}
