/** The two mails behind the cancel button (server/billing.ts). */
import type { Lang, MailMessage } from "./mail.js";

const OWNER_EMAIL = "joshua.briggs@fakundiae.com";

interface Notice {
  important: boolean;
  received: Date;
  /** Unix seconds the subscription ends, or null when none was found. */
  end: number | null;
  /** True when Stripe could not be reached. */
  failed: boolean;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const message = (to: string, subject: string, text: string): MailMessage => ({
  to,
  subject,
  text: `${text}\n`,
  html: `<p style="white-space:pre-line;font-family:Arial,sans-serif;font-size:16px;line-height:1.5">${esc(text)}</p>`,
});

const when = (d: Date, lang: Lang) =>
  d.toLocaleString(lang === "de" ? "de-DE" : "en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Berlin" });

/** The confirmation to the person: content, date and time of receipt, end of contract. */
export function cancellationMessage(n: Notice & { lang: Lang; to: string }): MailMessage {
  const de = n.lang === "de";
  const end = n.end ? when(new Date(n.end * 1000), n.lang) : "";
  const lines = [
    de
      ? `Ihre Kündigung von Fakundiae Pro ist am ${when(n.received, "de")} Uhr bei uns eingegangen.`
      : `We received your cancellation of Fakundiae Pro on ${when(n.received, "en")} (German time).`,
    de
      ? `Art der Kündigung: ${n.important ? "außerordentlich, aus wichtigem Grund" : "ordentlich, zum nächstmöglichen Zeitpunkt"}.`
      : `Type of cancellation: ${n.important ? "extraordinary, for good cause" : "ordinary, at the earliest possible date"}.`,
    n.failed
      ? de ? "Den Beendigungszeitpunkt bestätigen wir Ihnen gesondert." : "We will confirm the end date separately."
      : end
        ? de ? `Ihr Abonnement endet am ${end} Uhr. Es wird nicht verlängert.` : `Your subscription ends on ${end}. It will not renew.`
        : de
          ? `Unter dieser E-Mail-Adresse haben wir kein laufendes Abonnement gefunden. Falls Sie eines haben, schreiben Sie uns an ${OWNER_EMAIL}.`
          : `We found no running subscription under this email address. If you have one, write to ${OWNER_EMAIL}.`,
    ...(n.important
      ? [de ? "Ihren wichtigen Grund prüfen wir und melden uns bei Ihnen." : "We will check your reason and get back to you."]
      : []),
  ];
  return message(n.to, de ? "Bestätigung Ihrer Kündigung" : "Confirmation of your cancellation", lines.join("\n\n"));
}

/** The owner's copy, with what was typed. */
export function cancellationNotice(n: Notice & { email: string; name: string; reason: string }): MailMessage {
  const todo = n.failed || !n.end || n.important;
  return message(
    OWNER_EMAIL,
    `${todo ? "PRÜFEN: " : ""}Kündigung Fakundiae Pro`,
    [
      `Eingang: ${when(n.received, "de")}`,
      `Name: ${n.name}`,
      `E-Mail: ${n.email}`,
      `Art: ${n.important ? "außerordentlich" : "ordentlich"}`,
      `Grund: ${n.reason || "-"}`,
      n.failed
        ? "Stripe war nicht erreichbar: bitte VON HAND in Stripe kündigen."
        : n.end
          ? `In Stripe zum ${when(new Date(n.end * 1000), "de")} gekündigt.`
          : "Kein laufendes Abo zu dieser Adresse gefunden.",
    ].join("\n"),
  );
}
