import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import { confirmEmail } from "@/lib/account";
import { accountErrorKey } from "@/components/AccountSection";
import { buttonClass } from "@/components/Button";
import type { StringKey } from "@/lib/strings";

/** Where the "Confirm email" button in the confirmation email lands. */
export function ConfirmEmail() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [state, setState] = useState<"working" | "done" | StringKey>(token ? "working" : "accountErrBadLink");
  // StrictMode runs effects twice in development; one request is enough.
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    confirmEmail(token).then(
      () => setState("done"),
      (err) => setState(accountErrorKey(err)),
    );
  }, [token]);

  return (
    <div className="pt-2 lg:pt-0">
      <h1 className="text-2xl font-semibold text-ink">{t("confirmPageTitle")}</h1>
      {state === "working" ? (
        <p role="status" className="mt-3 text-sm text-muted">
          …
        </p>
      ) : state === "done" ? (
        <>
          <p role="status" className="mt-3 max-w-prose text-base leading-relaxed text-ink">
            {t("confirmPageDone")}
          </p>
          <Link to="/" className={`${buttonClass("patina")} mt-6`}>
            {t("goToToday")}
          </Link>
        </>
      ) : (
        <>
          <p role="alert" className="mt-3 max-w-prose text-base leading-relaxed text-ink">
            {t(state)}
          </p>
          <Link to="/settings" className={`${buttonClass("ghost")} mt-6`}>
            {t("goToSettings")}
          </Link>
        </>
      )}
    </div>
  );
}
