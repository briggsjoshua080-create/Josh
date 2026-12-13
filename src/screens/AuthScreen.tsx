import { Fragment, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import {
  emailHasAccount,
  forgotPassword,
  refreshVerification,
  resendConfirmation,
  signIn,
  signOut,
  useAccount,
} from "@/lib/account";
import { accountErrorKey } from "@/lib/accountErrors";
import type { StringKey } from "@/lib/strings";
import { Button } from "@/components/Button";
import { FakundiaeMark } from "@/components/FakundiaeMark";
import { Icon } from "@/components/Icon";
import { PasswordField } from "@/components/PasswordField";

type Step = "start" | "email" | "login" | "create" | "forgot" | "forgotSent";

/** Where "Back" goes from each step. */
const BACK: Record<Exclude<Step, "start">, Step> = {
  email: "start",
  login: "email",
  create: "email",
  forgot: "login",
  forgotSent: "login",
};

const INPUT = "box-control h-cta w-full px-md text-base";
const LINK = "underline underline-offset-4 hover:text-ink";

/** Fills {name} slots in a translated sentence with elements, so links keep their grammar in both languages. */
function withParts(template: string, parts: Record<string, ReactNode>): ReactNode {
  return template.split(/(\{\w+\})/).map((chunk, i) => {
    const slot = chunk.match(/^\{(\w+)\}$/)?.[1];
    return <Fragment key={i}>{slot && slot in parts ? parts[slot] : chunk}</Fragment>;
  });
}

/**
 * The door to the app: one screen for logging in and signing up. The artwork
 * sits up top and everything you press sits at thumb height. There is no
 * heading and no card; the email form opens only after "Continue with email".
 * Whether to ask for a repeated password is decided by whether the address
 * already has an account.
 */
export function AuthScreen() {
  const { t, lang } = useI18n();
  const { account } = useAccount();
  const [step, setStep] = useState<Step>("start");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<StringKey | null>(null);
  const [note, setNote] = useState<StringKey | null>(null);

  // Signed in but not confirmed: the screen waits for the emailed link.
  const waiting = !!account && !account.verified;

  useEffect(() => {
    if (!waiting) return;
    // The link may be opened on another device, so keep asking quietly.
    const check = () => void refreshVerification().catch(() => {});
    const id = setInterval(check, 4000);
    const onVisible = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [waiting]);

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

  function goTo(next: Step) {
    setStep(next);
    setError(null);
    setNote(null);
    setPassword("");
    setRepeat("");
    setShowPassword(false);
  }

  function submitEmail(e: FormEvent) {
    e.preventDefault();
    void run(async () => setStep((await emailHasAccount(email)) ? "login" : "create"));
  }

  function submitLogin(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError("accountErrBadPassword");
    void run(async () => {
      await signIn(email, password, lang);
    });
  }

  function submitCreate(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError("accountErrBadPassword");
    if (password !== repeat) return setError("authPasswordsDiffer");
    void run(async () => {
      const out = await signIn(email, password, lang);
      if (!out.verified && !out.mailSent) setNote("accountMailFailed");
    });
  }

  function submitForgot(e: FormEvent) {
    e.preventDefault();
    void run(async () => {
      await forgotPassword(email, lang);
      setStep("forgotSent");
    });
  }

  const errorLine = error && (
    <p role="alert" className="rounded-(--radius-control) bg-bad/10 px-md py-ms text-sm text-bad">
      {t(error)}
    </p>
  );

  /** The email that was typed, with a way back to change it. */
  const emailRow = (
    <div className="flex items-center justify-between gap-sm">
      <p className="min-w-0 break-all text-base text-ink">{email.trim()}</p>
      <button
        type="button"
        onClick={() => goTo("email")}
        className="min-h-tap shrink-0 text-sm text-muted underline underline-offset-4 hover:text-ink"
      >
        {t("authChange")}
      </button>
    </div>
  );

  const field = (
    id: string,
    label: StringKey,
    props: { type: string; value: string; set: (v: string) => void; autoComplete: string; autoFocus?: boolean },
  ) => (
    <div className="flex flex-col gap-sm">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {t(label)}
      </label>
      <input
        id={id}
        type={props.type}
        autoComplete={props.autoComplete}
        autoFocus={props.autoFocus}
        autoCapitalize="none"
        spellCheck={false}
        required
        value={props.value}
        onChange={(e) => props.set(e.target.value)}
        className={INPUT}
      />
    </div>
  );

  const emailField = field("auth-email", "accountEmail", {
    type: "email",
    value: email,
    set: setEmail,
    autoComplete: "email",
    autoFocus: true,
  });

  let body: ReactNode;
  if (waiting && account) {
    body = (
      <div className="flex flex-col gap-md">
        <div>
          <h1 className="text-base font-medium text-ink">{t("accountUnverifiedTitle")}</h1>
          <p className="mt-xs text-sm leading-24 text-muted">
            {t("accountUnverifiedBody", { email: account.email })}
          </p>
        </div>
        {note && (
          <p role="status" className="text-sm text-muted">
            {t(note)}
          </p>
        )}
        {errorLine}
        <Button
          size="lg"
          variant="patina"
          className="w-full"
          loading={busy}
          onClick={() =>
            void run(async () => {
              if (!(await refreshVerification())) setNote("accountNotYet");
            })
          }
        >
          {t("accountConfirmedCheck")}
        </Button>
        <Button
          size="lg"
          variant="ghost"
          className="w-full"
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
        <button
          type="button"
          disabled={busy}
          onClick={() => void run(() => signOut())}
          className="min-h-tap self-start text-sm text-muted underline underline-offset-4 hover:text-ink"
        >
          {t("accountOtherEmail")}
        </button>
      </div>
    );
  } else if (step === "start") {
    body = (
      <Button size="lg" variant="patina" className="w-full" onClick={() => goTo("email")}>
        {t("authContinueEmail")}
      </Button>
    );
  } else if (step === "email") {
    body = (
      <form onSubmit={submitEmail} className="flex flex-col gap-md" noValidate>
        {emailField}
        {errorLine}
        <Button type="submit" size="lg" variant="patina" className="w-full" loading={busy} disabled={!email.trim()}>
          {busy ? t("authChecking") : t("authContinue")}
        </Button>
      </form>
    );
  } else if (step === "login") {
    body = (
      <form onSubmit={submitLogin} className="flex flex-col gap-md" noValidate>
        {emailRow}
        <PasswordField
          id="auth-password"
          label="accountPassword"
          value={password}
          onChange={setPassword}
          visible={showPassword}
          onToggle={() => setShowPassword((v) => !v)}
          autoComplete="current-password"
          autoFocus
        />
        {errorLine}
        <Button type="submit" size="lg" variant="patina" className="w-full" loading={busy} disabled={!password}>
          {busy ? t("authLoggingIn") : t("authLogIn")}
        </Button>
        <button
          type="button"
          onClick={() => goTo("forgot")}
          className="min-h-tap self-start text-sm text-muted underline underline-offset-4 hover:text-ink"
        >
          {t("accountForgot")}
        </button>
      </form>
    );
  } else if (step === "create") {
    body = (
      <form onSubmit={submitCreate} className="flex flex-col gap-md" noValidate>
        {emailRow}
        <p className="text-sm text-muted">{t("authNewHint")}</p>
        <PasswordField
          id="auth-password"
          label="accountPassword"
          value={password}
          onChange={setPassword}
          visible={showPassword}
          onToggle={() => setShowPassword((v) => !v)}
          autoComplete="new-password"
          autoFocus
        />
        <PasswordField
          id="auth-repeat"
          label="authRepeatPassword"
          value={repeat}
          onChange={setRepeat}
          visible={showPassword}
          onToggle={() => setShowPassword((v) => !v)}
          autoComplete="new-password"
        />
        {errorLine}
        <p className="text-sm leading-24 text-muted">
          {withParts(t("authConsent"), {
            terms: (
              <Link to="/terms" className={LINK}>
                {t("legalTerms")}
              </Link>
            ),
            privacy: (
              <Link to="/privacy" className={LINK}>
                {t("legalPrivacy")}
              </Link>
            ),
          })}
        </p>
        <Button type="submit" size="lg" variant="patina" className="w-full" loading={busy} disabled={!password || !repeat}>
          {busy ? t("authCreating") : t("authCreate")}
        </Button>
      </form>
    );
  } else if (step === "forgot") {
    body = (
      <form onSubmit={submitForgot} className="flex flex-col gap-md" noValidate>
        <p className="text-sm leading-24 text-muted">{t("accountForgotIntro")}</p>
        {emailField}
        {errorLine}
        <Button type="submit" size="lg" variant="patina" className="w-full" loading={busy} disabled={!email.trim()}>
          {busy ? t("accountForgotSending") : t("accountForgotSend")}
        </Button>
      </form>
    );
  } else {
    body = (
      <div className="flex flex-col gap-md">
        <p role="status" className="text-base leading-28 text-ink">
          {t("accountForgotSent", { email: email.trim() })}
        </p>
        <Button size="lg" variant="ghost" className="w-full" onClick={() => goTo("login")}>
          {t("accountBackToSignIn")}
        </Button>
      </div>
    );
  }

  return (
    <main className="fixed inset-0 overflow-y-auto bg-bg">
      <div className="mx-auto flex min-h-full max-w-(--container-md) flex-col px-edge pb-safe pt-safe">
        <div className="h-tap">
          {!waiting && step !== "start" && (
            <button
              type="button"
              onClick={() => goTo(BACK[step])}
              className="-ml-sm inline-flex min-h-tap items-center gap-xs px-sm text-sm text-muted hover:text-ink"
            >
              <Icon name="back" size={20} />
              {t("authBack")}
            </button>
          )}
        </div>

        <div className="flex flex-1 items-center justify-center py-lg">
          <FakundiaeMark drawing={false} style={{ width: "clamp(88px, 21dvh, 184px)", height: "auto" }} />
        </div>

        {body}

        <footer className="mt-xl text-center text-sm leading-24 text-muted">
          <p>{t("authDevNote")}</p>
          <p className="mt-xs">
            <Link to="/terms" className={`${LINK} inline-flex min-h-tap items-center`}>
              {t("legalTerms")}
            </Link>
            <span aria-hidden="true" className="mx-sm">
              ·
            </span>
            <Link to="/privacy" className={`${LINK} inline-flex min-h-tap items-center`}>
              {t("legalPrivacy")}
            </Link>
          </p>
        </footer>
      </div>
    </main>
  );
}
