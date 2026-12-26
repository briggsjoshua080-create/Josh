/** The mails for the contract confirmation and the withdrawal button (server/billing.ts). */
import type { Lang, MailMessage } from "./mail.js";
import { eur, resolveDoc } from "../src/legal/facts.js";
import { PRO_PRICES } from "../src/legal/owner.js";
import { terms } from "../src/legal/terms.js";

const OWNER_EMAIL = "joshua.briggs@fakundiae.com";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const message = (to: string, subject: string, text: string): MailMessage => ({
  to,
  subject,
  text: `${text}\n`,
  html: `<p style="white-space:pre-line;font-family:Arial,sans-serif;font-size:16px;line-height:1.5">${esc(text)}</p>`,
});

const when = (d: Date, lang: Lang) =>
  d.toLocaleString(lang === "de" ? "de-DE" : "en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Berlin" });

/** The confirmation of the contract: what was bought, plus the full terms with the withdrawal notice and form. */
export function contractMessage(c: {
  to: string;
  lang: Lang;
  interval: "month" | "year" | null;
  /** Unix seconds, or null when there is no trial. */
  trialEnd: number | null;
  concluded: Date;
}): MailMessage {
  const de = c.lang === "de";
  const year = c.interval === "year";
  const price = eur(year ? PRO_PRICES.yearly : PRO_PRICES.monthly, c.lang);
  const trial = c.trialEnd ? when(new Date(c.trialEnd * 1000), c.lang) : "";
  const doc = resolveDoc(terms[c.lang], c.lang);
  const full = doc.sections
    .map((s) => [s.heading, ...(s.paragraphs ?? []), ...(s.items ?? [])].join("\n\n"))
    .join("\n\n");
  const lines = [
    de ? "Ihr Vertrag über Fakundiae Pro ist geschlossen." : "Your contract for Fakundiae Pro has been concluded.",
    de ? `Vertragsschluss: ${when(c.concluded, c.lang)} Uhr` : `Concluded: ${when(c.concluded, c.lang)} (German time)`,
    de ? `Preis: ${price} pro ${year ? "Jahr" : "Monat"}` : `Price: ${price} per ${year ? "year" : "month"}`,
    ...(trial ? [de ? `Kostenlos bis ${trial} Uhr, danach wird abgebucht.` : `Free until ${trial}, then charged.`] : []),
    de
      ? "Das Abonnement verlängert sich, bis Sie kündigen. Unten stehen die Bedingungen mit Widerrufsbelehrung und Muster-Widerrufsformular."
      : "The subscription renews until you cancel. The terms below include the withdrawal notice and the model withdrawal form.",
    doc.title,
    full,
  ];
  return message(c.to, de ? "Ihre Bestellung: Fakundiae Pro" : "Your order: Fakundiae Pro", lines.join("\n\n"));
}

interface Withdrawal {
  name: string;
  email: string;
  /** What the person typed as the order date; may be empty. */
  ordered: string;
  received: Date;
  lang: Lang;
}

const content = (w: Withdrawal, lang: Lang) => {
  const de = lang === "de";
  return [
    de ? "Ich widerrufe meinen Vertrag über Fakundiae Pro." : "I withdraw from my contract for Fakundiae Pro.",
    `Name: ${w.name}`,
    `${de ? "E-Mail" : "Email"}: ${w.email}`,
    ...(w.ordered ? [`${de ? "Bestellt am" : "Ordered on"}: ${w.ordered}`] : []),
  ].join("\n");
};

/** The acknowledgement of receipt: content, date and time. */
export function withdrawalMessage(w: Withdrawal): MailMessage {
  const de = w.lang === "de";
  return message(
    w.email,
    de ? "Eingang Ihres Widerrufs" : "We received your withdrawal",
    [
      de ? `Ihr Widerruf ist am ${when(w.received, "de")} Uhr bei uns eingegangen.` : `We received your withdrawal on ${when(w.received, "en")} (German time).`,
      content(w, w.lang),
    ].join("\n\n"),
  );
}

/** The owner's copy: what to do by hand. */
export function withdrawalNotice(w: Withdrawal & { found: boolean; failed: boolean }): MailMessage {
  return message(
    OWNER_EMAIL,
    "PRÜFEN: Widerruf Fakundiae Pro",
    [
      `Eingang: ${when(w.received, "de")}`,
      content(w, "de"),
      w.failed
        ? "Stripe war nicht erreichbar: bitte VON HAND in Stripe kündigen."
        : w.found
          ? "Die Verlängerung ist in Stripe abgeschaltet."
          : "Kein laufendes Abo zu dieser Adresse gefunden.",
      "Zu tun: Frist prüfen (14 Tage), Abo in Stripe sofort beenden und binnen 14 Tagen erstatten.",
    ].join("\n\n"),
  );
}
