import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import { appHref } from "@/lib/appBase";
import { markEntry } from "@/lib/appEntry";
import { confirmEmail } from "@/lib/account";
import { accountErrorKey } from "@/lib/accountErrors";
import { buttonClass } from "@/components/Button";
import { SlowLoader } from "@/components/Spinner";
import type { StringKey } from "@/lib/strings";

/** Where the "Confirm email" button in the confirmation email lands. */
export function ConfirmEmail() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [state, setState] = useState<"working" | "done" | StringKey>(token ? "working" : "accountErrBadLink");
  // StrictMode runs effects twice in development; one request is enough.
  const started = useRef(false);

  // The emailed link is a way in: "Open the app" below must not bounce.
  useEffect(markEntry, []);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    confirmEmail(token).then(
      () => setState("done"),
      (err) => setState(accountErrorKey(err)),
    );
  }, [token]);

  return (
    <div className="pt-md lg:pt-0">
      <h1 className="text-2xl font-semibold text-ink">{t("confirmPageTitle")}</h1>
      {state === "working" ? (
        <SlowLoader label={t("authChecking")} className="mt-sm justify-start" />
      ) : state === "done" ? (
        <>
          <p role="status" className="mt-sm max-w-prose text-base leading-28 text-ink">
            {t("confirmPageDone")}
          </p>
          {/* These pages open on the website (emailed links); the app is at /app. */}
          <a href={appHref()} className={`${buttonClass("patina")} mt-md`}>
            {t("goToApp")}
          </a>
        </>
      ) : (
        <p role="alert" className="mt-sm max-w-prose text-base leading-28 text-ink">
          {t(state)}
        </p>
      )}
    </div>
  );
}
