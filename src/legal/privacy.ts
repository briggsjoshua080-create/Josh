import type { LegalPage } from "./types";

/**
 * Privacy notice (DSGVO Art. 13). Every statement traces to the code:
 * server/account.ts (account, tokens, counters), server/coach.ts and
 * src/lib/feedback.ts (what the coach receives), server/mail.ts (emails),
 * src/lib/speech.ts (microphone, browser speech recognition), vercel.json
 * (hosting, content security policy). Providers are pinned to the code by
 * tests/legal/legal.test.ts. Retention is described as it IS: no job deletes
 * idle accounts, so no such period is promised.
 *
 * The "Payment (Pro)" section is written ahead of the payment feature (Stripe
 * Checkout, hosted by Stripe). When it is built it must do exactly what the
 * section says; docs/BILLING_LAUNCH.md lists those obligations.
 * `buildPrivacy(false)` is the wording without payment.
 */
export function buildPrivacy(withPayment: boolean): LegalPage {
  const sub = withPayment;
  return {
    de: {
      title: "Datenschutzerklärung",
      sections: [
        {
          heading: "Verantwortlicher",
          paragraphs: [
            "Verantwortlicher im Sinne der Datenschutz-Grundverordnung (DSGVO) ist {provider}. E-Mail: {email}.",
            "Ein Datenschutzbeauftragter ist nicht benannt.",
          ],
        },
        {
          heading: "Überblick",
          paragraphs: [
            sub
              ? "Fakundiae setzt keine Cookies, keine Werbe- oder Analysedienste und keine Skripte oder Schriften Dritter ein. Ihr Audio wird nicht gespeichert. Gespeichert werden die Daten, die für Ihr Konto und Ihren Übungsverlauf erforderlich sind. Für das Feedback wird der Text Ihres Beitrags an Anthropic übermittelt, für die Bezahlung von Pro an Stripe."
              : "Fakundiae setzt keine Cookies, keine Werbe- oder Analysedienste und keine Skripte oder Schriften Dritter ein. Ihr Audio wird nicht gespeichert. Gespeichert werden die Daten, die für Ihr Konto und Ihren Übungsverlauf erforderlich sind. Für das Feedback wird der Text Ihres Beitrags an Anthropic übermittelt.",
          ],
        },
        {
          heading: "Besuch der Website und Hosting",
          paragraphs: [
            "Website und Anwendung werden bei Vercel Inc. (USA) betrieben. Beim Aufruf verarbeitet Vercel technisch erforderliche Daten, insbesondere Ihre IP-Adresse, den Zeitpunkt, die aufgerufene Adresse und Browserangaben (Server-Logdateien), um die Seite auszuliefern und ihre Sicherheit und Stabilität zu gewährleisten. Rechtsgrundlage ist das berechtigte Interesse am sicheren Betrieb (Art. 6 Abs. 1 lit. f DSGVO). {transfer}",
          ],
        },
        {
          heading: "Nutzerkonto",
          paragraphs: [
            "Für ein Konto werden Ihre E-Mail-Adresse, Ihr Passwort ausschließlich als Hash (niemals im Klartext), der Zeitpunkt der Anlage und der Bestätigungsstatus der E-Mail-Adresse gespeichert. Bei der Anmeldung erhält Ihr Gerät ein Anmelde-Token; auf dem Server wird davon nur ein Hash gespeichert. Rechtsgrundlage ist die Vertragserfüllung (Art. 6 Abs. 1 lit. b DSGVO).",
            "Die Speicherung erfolgt in einer Datenbank bei Upstash{regionNote?}. Das Anmelde-Token ist ein Jahr gültig. Der Bestätigungslink ist 24 Stunden gültig, der Link zum Zurücksetzen des Passworts eine Stunde und nur einmal. Ein Konto besteht, bis Sie es in den Einstellungen löschen. Anmelde-Token anderer Geräte (ein Hash, zugeordnet zu Ihrer E-Mail-Adresse) bleiben bis zum Ablauf ihrer Gültigkeit gespeichert.",
          ],
        },
        {
          heading: "Übungsverlauf",
          paragraphs: [
            "Dazu zählen Transkripte Ihrer Beiträge, Bewertungen, Berichte, Erfahrungspunkte und Serien sowie Ihr Tageswort, Ihre Tagesaufgabe und Ihre Tipp-Häkchen. Diese Daten liegen auf Ihrem Gerät. Sobald Ihre E-Mail-Adresse bestätigt ist, werden sie mit Ihrem Konto bei Upstash abgeglichen, damit sie auf Ihren weiteren Geräten verfügbar sind und nicht verloren gehen. Rechtsgrundlage ist die Vertragserfüllung (Art. 6 Abs. 1 lit. b DSGVO). Die Daten bleiben gespeichert, bis Sie sie löschen.",
          ],
        },
        {
          heading: "KI-Feedback durch Anthropic",
          paragraphs: [
            "Für Ihren Coaching-Bericht übermittelt der Anbieter an Anthropic (USA), den Hersteller von Claude: den Text Ihres Transkripts, Titel und Text der Aufgabe, Kategorie, Schwierigkeit und Zielzeit, Dauer, Messwerte zu Ihrem Sprechen (zum Beispiel Tempo und Pausen) sowie kurze Angaben zu Ihren letzten, bis zu drei bewerteten Übungen (Titel, Punktzahl, Verbesserungshinweise). Ihr Audio und Ihre E-Mail-Adresse werden nicht übermittelt. Der Anbieter speichert diese Anfrage nicht auf dem Server.",
            "Rechtsgrundlage ist die Vertragserfüllung (Art. 6 Abs. 1 lit. b DSGVO). {transfer}",
            "Die Bewertung erfolgt automatisiert. Sie hat keine rechtliche oder in ähnlicher Weise erhebliche Wirkung für Sie; sie dient als Übungshilfe.",
          ],
        },
        {
          heading: "E-Mail-Versand",
          paragraphs: [
            "Bestätigungs-, Zurücksetzungs- und Passwort-geändert-Nachrichten versendet der Anbieter über Resend (USA). Resend erhält dafür Ihre E-Mail-Adresse und den Inhalt der Nachricht. Rechtsgrundlage ist die Vertragserfüllung (Art. 6 Abs. 1 lit. b DSGVO). {transfer} Werbliche E-Mails werden nicht versendet.",
          ],
        },
        {
          heading: "Kontakt per E-Mail",
          paragraphs: [
            "Wenn Sie dem Anbieter schreiben, verarbeitet er Ihre E-Mail-Adresse und den Inhalt Ihrer Nachricht, um Ihr Anliegen zu beantworten. Das Postfach wird bei Zoho (Zoho Corporation B.V., Niederlande) im europäischen Rechenzentrum geführt. Die Nachricht wird gelöscht, sobald Ihr Anliegen erledigt ist und keine gesetzliche Aufbewahrungspflicht besteht. Rechtsgrundlage ist die Vertragserfüllung bzw. das berechtigte Interesse an der Beantwortung von Anfragen (Art. 6 Abs. 1 lit. b und f DSGVO). {transfer}",
          ],
        },
        ...(sub
          ? [
              {
                heading: "Bezahlung von Pro (Stripe)",
                paragraphs: [
                  "Die Bezahlung von Fakundiae Pro erfolgt über Stripe (Stripe Payments Europe, Ltd., Irland). Die Bezahlseite wird von Stripe betrieben: Zahlungs- und Rechnungsdaten (etwa Karten- oder Kontodaten und Rechnungsanschrift) geben Sie dort ein; sie gehen unmittelbar an Stripe und nicht an den Anbieter. Der Anbieter übermittelt Stripe dafür Ihre E-Mail-Adresse.",
                  "Stripe teilt dem Anbieter mit, ob Ihr Abonnement besteht, welchen Tarif Sie gewählt haben, wann die Testphase und der Abrechnungszeitraum enden und ob gekündigt wurde. Diese Angaben werden zusammen mit Ihrer Stripe-Kundennummer Ihrem Konto in der Datenbank bei Upstash zugeordnet und mit der Löschung des Kontos gelöscht. Bei einer Kündigung ohne Anmeldung verarbeitet der Anbieter Ihren Namen, die E-Mail-Adresse, die Art der Kündigung und, falls angegeben, den Grund. Er gleicht die Adresse mit dieser Zuordnung ab, sendet Ihnen die Kündigungsbestätigung über Resend und sich selbst eine Kopie mit diesen Angaben in sein Postfach bei Zoho, um die Kündigung nachweisen zu können. Für einen Widerruf über die Schaltfläche „Vertrag widerrufen“ gilt dasselbe mit Ihrem Namen, Ihrer E-Mail-Adresse, dem Vertrag und, falls angegeben, dem Bestelldatum. Die Vertragsbestätigung nach dem Kauf wird ebenfalls über Resend versendet.",
                  "Rechtsgrundlagen sind die Vertragserfüllung (Art. 6 Abs. 1 lit. b DSGVO) und, soweit handels- und steuerrechtliche Aufbewahrungspflichten bestehen, die rechtliche Verpflichtung (Art. 6 Abs. 1 lit. c DSGVO). Diese Pflichten betreffen die bei Stripe geführten Zahlungs- und Rechnungsunterlagen und gelten unabhängig von der Löschung Ihres Kontos. Stripe verarbeitet Zahlungsdaten teils im Auftrag des Anbieters und teils in eigener Verantwortlichkeit, etwa zur Betrugsprävention und zur Erfüllung gesetzlicher Pflichten; hierfür gilt die Datenschutzerklärung von Stripe. {transfer} Wenn Sie nichts bezahlen, erhält Stripe keine Daten über Sie.",
                ],
              },
            ]
          : []),
        {
          heading: "Mikrofon und Spracherkennung",
          paragraphs: [
            "Die Anwendung greift nur auf Ihr Mikrofon zu, wenn Sie dies im Browser erlauben und eine Aufnahme starten. Lautstärke und Tonhöhe werden auf Ihrem Gerät gemessen. Das Audio wird weder gespeichert noch an den Server des Anbieters übermittelt.",
            "Für das Transkript nutzt die Anwendung die Spracherkennung Ihres Browsers. Dabei kann Ihr Browser Audio an dessen Anbieter übermitteln (Chrome an Google, Safari an Apple); es gelten deren Datenschutzbestimmungen. Dies geschieht im Browser und nicht über Fakundiae; der Anbieter erhält kein Audio. Bietet Ihr Browser diese Funktion nicht an, können Sie Ihre Antwort eintippen.",
          ],
        },
        {
          heading: "Missbrauchsschutz",
          paragraphs: [
            "Um das Erraten von Passwörtern sowie den Missbrauch des E-Mail-Versands und des KI-Feedbacks zu verhindern, zählt der Server Anfragen kurzzeitig: fehlgeschlagene Anmeldungen je E-Mail-Adresse und IP-Adresse (15 Minuten), versendete E-Mails (eine Stunde), KI-Anfragen je IP-Adresse (10 Minuten), Aufrufe der Bezahlfunktion je Konto (eine Stunde) sowie Kündigungen und Widerrufe je IP-Adresse (eine Stunde) und je E-Mail-Adresse (24 Stunden). Die Zähler verfallen anschließend selbsttätig. Rechtsgrundlage ist das berechtigte Interesse an Sicherheit und Kostenkontrolle (Art. 6 Abs. 1 lit. f DSGVO).",
          ],
        },
        {
          heading: "Speicher im Browser",
          paragraphs: [
            "Fakundiae setzt keine Cookies ein. Welche Einträge die Anwendung im Browser ablegt und zu welchem Zweck, ist auf der Seite „Cookies“ beschrieben. Rechtsgrundlage ist § 25 Abs. 2 Nr. 2 TDDDG.",
          ],
        },
        {
          heading: "Empfänger",
          paragraphs: [
            sub
              ? "Vercel (Hosting), Upstash (Datenbank), Resend (E-Mail-Versand), Anthropic (KI-Feedback) und Stripe (Bezahlung von Pro) verarbeiten Daten im Auftrag des Anbieters. {processors?} Eine Weitergabe darüber hinaus erfolgt nicht, es sei denn, der Anbieter ist hierzu gesetzlich verpflichtet."
              : "Vercel (Hosting), Upstash (Datenbank), Resend (E-Mail-Versand) und Anthropic (KI-Feedback) verarbeiten Daten im Auftrag des Anbieters. {processors?} Eine Weitergabe darüber hinaus erfolgt nicht, es sei denn, der Anbieter ist hierzu gesetzlich verpflichtet.",
          ],
        },
        {
          heading: "Ihre Rechte",
          paragraphs: [
            "Sie haben das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung und Datenübertragbarkeit sowie das Recht, der Verarbeitung auf Grundlage berechtigter Interessen zu widersprechen (Art. 15 bis 21 DSGVO). Eine Einwilligung können Sie jederzeit mit Wirkung für die Zukunft widerrufen. Bitte wenden Sie sich hierzu an {email}. Ihr Konto und alle darin gespeicherten Daten können Sie jederzeit selbst löschen: Einstellungen, „Daten zurücksetzen“.",
            "Sie haben das Recht, sich bei einer Datenschutz-Aufsichtsbehörde zu beschweren. Zuständig in Niedersachsen ist die Landesbeauftragte für den Datenschutz Niedersachsen, Prinzenstraße 5, 30159 Hannover.",
          ],
        },
        {
          heading: "Erforderliche Angaben",
          paragraphs: [
            "Für ein Konto sind Ihre E-Mail-Adresse und ein Passwort erforderlich. Ohne diese Angaben kann der Anbieter das Konto und den Abgleich zwischen Ihren Geräten nicht bereitstellen.",
          ],
        },
        {
          heading: "Alter",
          paragraphs: [
            sub
              ? "Fakundiae richtet sich an Personen ab {minAge} Jahren. Pro kann nur erwerben, wer mindestens {minAgePaid} Jahre alt ist."
              : "Fakundiae richtet sich an Personen ab {minAge} Jahren.",
          ],
        },
        {
          heading: "Änderungen",
          paragraphs: [
            "Ändert sich, was Fakundiae mit Daten tut, wird diese Seite in derselben Änderung angepasst. Das angegebene Datum bezeichnet den aktuellen Stand.",
          ],
        },
      ],
    },
    en: {
      title: "Privacy notice",
      sections: [
        {
          heading: "Controller",
          paragraphs: [
            "The controller within the meaning of the General Data Protection Regulation (GDPR) is {provider}. Email: {email}.",
            "No data protection officer has been appointed.",
          ],
        },
        {
          heading: "Overview",
          paragraphs: [
            sub
              ? "Fakundiae uses no cookies, no advertising or analytics services and no scripts or fonts from third parties. Your audio is not stored. The data required for your account and your practice history is stored. For feedback, the text of your contribution is transmitted to Anthropic, and for payment for Pro, data is transmitted to Stripe."
              : "Fakundiae uses no cookies, no advertising or analytics services and no scripts or fonts from third parties. Your audio is not stored. The data required for your account and your practice history is stored. For feedback, the text of your contribution is transmitted to Anthropic.",
          ],
        },
        {
          heading: "Visiting the website and hosting",
          paragraphs: [
            "The website and the application are operated at Vercel Inc. (USA). When you access them, Vercel processes technically necessary data, in particular your IP address, the time, the address requested and browser details (server log files), in order to deliver the page and to ensure its security and stability. The legal basis is the legitimate interest in secure operation (Art. 6(1)(f) GDPR). {transfer}",
          ],
        },
        {
          heading: "User account",
          paragraphs: [
            "For an account, your email address, your password solely as a hash (never as plain text), the time of creation and the confirmation status of the email address are stored. When you sign in, your device receives a sign-in token; the server stores only a hash of it. The legal basis is performance of the contract (Art. 6(1)(b) GDPR).",
            "Storage takes place in a database at Upstash{regionNote?}. The sign-in token is valid for one year. The confirmation link is valid for 24 hours, the password reset link for one hour and only once. An account exists until you delete it in Settings. Sign-in tokens of your other devices (a hash, linked to your email address) remain stored until they expire.",
          ],
        },
        {
          heading: "Practice history",
          paragraphs: [
            "This comprises transcripts of your contributions, scores, reports, experience points and streaks, as well as your word of the day, your daily challenge and your tip ticks. This data resides on your device. Once your email address is confirmed, it is synchronised with your account at Upstash so that it is available on your other devices and is not lost. The legal basis is performance of the contract (Art. 6(1)(b) GDPR). The data remains stored until you delete it.",
          ],
        },
        {
          heading: "AI feedback through Anthropic",
          paragraphs: [
            "For your coaching report, the Provider transmits to Anthropic (USA), the maker of Claude: the text of your transcript, the title and text of the prompt, category, difficulty and target length, duration, measurements of your delivery (for example pace and pauses) and brief details of your most recent scored exercises, up to three (title, score, improvement notes). Your audio and your email address are not transmitted. The Provider does not store this request on the server.",
            "The legal basis is performance of the contract (Art. 6(1)(b) GDPR). {transfer}",
            "The scoring is automated. It has no legal or similarly significant effect on you; it serves as a practice aid.",
          ],
        },
        {
          heading: "Email delivery",
          paragraphs: [
            "The Provider sends confirmation, reset and password-changed messages through Resend (USA). Resend receives your email address and the content of the message for this purpose. The legal basis is performance of the contract (Art. 6(1)(b) GDPR). {transfer} No marketing emails are sent.",
          ],
        },
        {
          heading: "Contact by email",
          paragraphs: [
            "If you write to the Provider, your email address and the content of your message are processed in order to answer you. The mailbox is run by Zoho (Zoho Corporation B.V., Netherlands) in its European data centre. The message is deleted once your matter is settled and no statutory retention duty applies. The legal basis is performance of the contract or the legitimate interest in answering enquiries (Art. 6 (1) (b) and (f) GDPR). {transfer}",
          ],
        },
        ...(sub
          ? [
              {
                heading: "Payment for Pro (Stripe)",
                paragraphs: [
                  "Payment for Fakundiae Pro is processed by Stripe (Stripe Payments Europe, Ltd., Ireland). The payment page is operated by Stripe: you enter payment and billing data there (for example card or bank details and billing address); it goes directly to Stripe and not to the Provider. For this purpose, the Provider transmits your email address to Stripe.",
                  "Stripe informs the Provider whether your subscription exists, which plan you have chosen, when the trial and the billing period end and whether it has been cancelled. This information is assigned, together with your Stripe customer number, to your account in the database at Upstash and is deleted when the account is deleted. If you cancel without signing in, the Provider processes your name, the email address, the type of cancellation and, if you give one, the reason. It matches the address against this record, sends you the confirmation of cancellation through Resend, and sends itself a copy with these details to its mailbox at Zoho as proof of the cancellation. The same applies to a withdrawal through the button “Withdraw from contract here”, with your name, email address, the contract and, if you give it, the date of the order. The contract confirmation after a purchase is also sent through Resend.",
                  "The legal bases are performance of the contract (Art. 6(1)(b) GDPR) and, where commercial and tax-law retention obligations apply, legal obligation (Art. 6(1)(c) GDPR). Those obligations concern the payment and invoicing records kept at Stripe and apply regardless of the deletion of your account. Stripe processes payment data partly on behalf of the Provider and partly under its own responsibility, for example for fraud prevention and to meet legal obligations; Stripe’s privacy policy applies to that processing. {transfer} If you make no payment, Stripe receives no data about you.",
                ],
              },
            ]
          : []),
        {
          heading: "Microphone and speech recognition",
          paragraphs: [
            "The application accesses your microphone only if you allow this in your browser and start a recording. Volume and pitch are measured on your device. The audio is neither stored nor transmitted to the Provider’s server.",
            "For the transcript, the application uses your browser’s speech recognition. Your browser may transmit audio to its provider for this purpose (Chrome to Google, Safari to Apple), subject to their privacy terms. This takes place in the browser and not through Fakundiae; the Provider receives no audio. If your browser does not offer this function, you can type your answer.",
          ],
        },
        {
          heading: "Abuse protection",
          paragraphs: [
            "To prevent password guessing and abuse of email delivery and AI feedback, the server briefly counts requests: failed sign-ins per email address and IP address (15 minutes), emails sent (one hour), AI requests per IP address (10 minutes), calls to the payment function per account (one hour), and cancellations and withdrawals per IP address (one hour) and per email address (24 hours). The counters then expire automatically. The legal basis is the legitimate interest in security and cost control (Art. 6(1)(f) GDPR).",
          ],
        },
        {
          heading: "Browser storage",
          paragraphs: [
            "Fakundiae uses no cookies. Which entries the application keeps in your browser, and for what purpose, is described on the “Cookies” page. The legal basis is § 25 (2) no. 2 TDDDG.",
          ],
        },
        {
          heading: "Recipients",
          paragraphs: [
            sub
              ? "Vercel (hosting), Upstash (database), Resend (email delivery), Anthropic (AI feedback) and Stripe (payment for Pro) process data on behalf of the Provider. {processors?} Data is not disclosed beyond this unless the Provider is legally obliged to do so."
              : "Vercel (hosting), Upstash (database), Resend (email delivery) and Anthropic (AI feedback) process data on behalf of the Provider. {processors?} Data is not disclosed beyond this unless the Provider is legally obliged to do so.",
          ],
        },
        {
          heading: "Your rights",
          paragraphs: [
            "You have the right of access, rectification, erasure, restriction of processing and data portability, as well as the right to object to processing based on legitimate interests (Art. 15 to 21 GDPR). You may withdraw any consent at any time with effect for the future. Please contact {email} for this purpose. You can delete your account and all data stored in it yourself at any time: Settings, “Reset data”.",
            "You have the right to lodge a complaint with a data protection supervisory authority. In Lower Saxony, this is the Landesbeauftragte für den Datenschutz Niedersachsen, Prinzenstraße 5, 30159 Hannover, Germany.",
          ],
        },
        {
          heading: "Required information",
          paragraphs: [
            "An account requires your email address and a password. Without this information, the Provider cannot offer the account or synchronisation between your devices.",
          ],
        },
        {
          heading: "Age",
          paragraphs: [
            sub
              ? "Fakundiae is intended for persons aged {minAge} and over. Only persons aged {minAgePaid} or over may purchase Pro."
              : "Fakundiae is intended for persons aged {minAge} and over.",
          ],
        },
        {
          heading: "Changes",
          paragraphs: [
            "If what Fakundiae does with data changes, this page is amended in the same change. The date stated indicates the current version.",
          ],
        },
      ],
    },
  };
}

/** The notice as served: it already describes payment for Pro, so launch needs no rewrite. */
export const privacy: LegalPage = buildPrivacy(true);
