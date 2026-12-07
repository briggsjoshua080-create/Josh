/**
 * Transactional email through Resend (https://resend.com). Server-only: it
 * reads RESEND_API_KEY, so never import it from src/.
 */

export type Lang = "en" | "de";

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Sends one message; throws if it could not be handed to the mail provider. */
export type Mailer = (msg: MailMessage) => Promise<void>;

const DEFAULT_FROM = "Fakundiae <no-reply@fakundiae.com>";
const DEFAULT_APP_URL = "https://www.fakundiae.com";

export function appUrl(env: Record<string, string | undefined>): string {
  return (env.APP_URL || DEFAULT_APP_URL).replace(/\/+$/, "");
}

/** The real mailer, or null when no key is configured (dev, tests). */
export function resendMailer(env: Record<string, string | undefined>): Mailer | null {
  const key = env.RESEND_API_KEY;
  if (!key) return null;
  const from = env.MAIL_FROM || DEFAULT_FROM;
  return async (msg) => {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ from, to: [msg.to], subject: msg.subject, text: msg.text, html: msg.html }),
    });
    if (!res.ok) {
      // Log the provider's reason server-side only; the client just learns it failed.
      console.error("Resend rejected an email:", res.status, await res.text().catch(() => ""));
      throw new Error(`mail_failed_${res.status}`);
    }
  };
}

/* ————— Message copy. German uses "du", like the app. ————— */

interface Copy {
  subject: string;
  intro: string;
  button: string;
  outro: string;
}

const COPY: Record<"verify" | "reset", Record<Lang, Copy>> = {
  verify: {
    en: {
      subject: "Confirm your email for Fakundiae",
      intro: "Confirm this email address to start saving your progress to your Fakundiae account.",
      button: "Confirm email",
      outro: "This link works for 24 hours. If you didn't create an account, ignore this email and nothing happens.",
    },
    de: {
      subject: "Bestätige deine E-Mail für Fakundiae",
      intro: "Bestätige diese E-Mail-Adresse, damit dein Fortschritt in deinem Fakundiae-Konto gesichert wird.",
      button: "E-Mail bestätigen",
      outro: "Der Link gilt 24 Stunden. Wenn du kein Konto angelegt hast, ignoriere diese E-Mail – dann passiert nichts.",
    },
  },
  reset: {
    en: {
      subject: "Reset your Fakundiae password",
      intro: "Someone asked to reset the password for your Fakundiae account. Choose a new one with the button below.",
      button: "Choose a new password",
      outro: "This link works once, for 1 hour. If it wasn't you, ignore this email: your password stays as it is.",
    },
    de: {
      subject: "Setze dein Fakundiae-Passwort zurück",
      intro: "Jemand hat darum gebeten, das Passwort für dein Fakundiae-Konto zurückzusetzen. Wähle mit dem Button unten ein neues.",
      button: "Neues Passwort wählen",
      outro: "Der Link funktioniert einmal und eine Stunde lang. Wenn du das nicht warst, ignoriere diese E-Mail – dein Passwort bleibt, wie es ist.",
    },
  },
};

const CHANGED: Record<Lang, { subject: string; body: string }> = {
  en: {
    subject: "Your Fakundiae password was changed",
    body: "The password for your Fakundiae account was just changed, and any other devices were signed out. If this was you, there's nothing to do. If it wasn't, use “Forgot password?” in Settings to take the account back.",
  },
  de: {
    subject: "Dein Fakundiae-Passwort wurde geändert",
    body: "Das Passwort für dein Fakundiae-Konto wurde gerade geändert, und alle anderen Geräte wurden abgemeldet. Wenn du das warst, musst du nichts tun. Wenn nicht, nutze in den Einstellungen „Passwort vergessen?“, um dir das Konto zurückzuholen.",
  },
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Plain, single-column layout; the button uses the app's patina-dark with vellum text. */
function layout(lang: Lang, bodyHtml: string): string {
  return `<!doctype html><html lang="${lang}"><body style="margin:0;padding:24px;background:#f4efe3;font-family:Arial,Helvetica,sans-serif;color:#170609">
<div style="max-width:480px;margin:0 auto;font-size:16px;line-height:1.5">
<p style="margin:0 0 24px;font-size:20px;font-weight:bold">Fakundiae</p>
${bodyHtml}
</div></body></html>`;
}

export function linkMessage(kind: "verify" | "reset", lang: Lang, to: string, url: string): MailMessage {
  const c = COPY[kind][lang];
  const html = layout(
    lang,
    `<p style="margin:0 0 24px">${esc(c.intro)}</p>
<p style="margin:0 0 24px"><a href="${esc(url)}" style="display:inline-block;padding:12px 24px;background:#1f4d4a;color:#efdfbb;text-decoration:none;border-radius:8px;font-weight:bold">${esc(c.button)}</a></p>
<p style="margin:0 0 16px;font-size:14px;color:#555">${esc(c.outro)}</p>
<p style="margin:0;font-size:13px;color:#555;word-break:break-all">${esc(url)}</p>`,
  );
  return { to, subject: c.subject, text: `${c.intro}\n\n${url}\n\n${c.outro}\n`, html };
}

export function passwordChangedMessage(lang: Lang, to: string): MailMessage {
  const c = CHANGED[lang];
  return { to, subject: c.subject, text: `${c.body}\n`, html: layout(lang, `<p style="margin:0">${esc(c.body)}</p>`) };
}
