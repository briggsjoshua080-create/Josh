import type { LegalPage } from "./types";

/**
 * Privacy notice (DSGVO Art. 13). Every statement traces to the code:
 * server/account.ts (account, tokens, counters), server/coach.ts and
 * src/lib/feedback.ts (what the coach receives), server/mail.ts (emails),
 * src/lib/speech.ts (microphone, browser speech recognition), vercel.json
 * (hosting, content security policy), server/billing.ts (Stripe payments and
 * the subscription record). Providers are pinned to the code by
 * tests/legal/legal.test.ts. Retention is described as it IS: no job deletes
 * idle accounts, so no such period is promised.
 */
export const privacy: LegalPage = {
  de: {
    title: "Datenschutzerklärung",
    sections: [
      {
        heading: "Verantwortlich",
        paragraphs: [
          "{name}, {address}. E-Mail: {email}.",
          "Einen Datenschutzbeauftragten habe ich nicht benannt.",
        ],
      },
      {
        heading: "Kurz gesagt",
        paragraphs: [
          "Fakundiae setzt keine Cookies, keine Werbe- oder Analyse-Dienste und keine Skripte oder Schriften von Dritten ein. Dein Audio wird nicht gespeichert. Gespeichert wird, was du für dein Konto und deinen Übungsverlauf brauchst. Für das Feedback geht der Text deiner Rede an Anthropic.",
        ],
      },
      {
        heading: "Besuch der Website und Hosting",
        paragraphs: [
          "Die Website und die App laufen bei Vercel Inc. (USA). Beim Aufruf verarbeitet Vercel technisch notwendige Daten, vor allem deine IP-Adresse, Zeitpunkt, aufgerufene Adresse und Browser-Angaben (Server-Logdateien), um die Seite auszuliefern und sie sicher und stabil zu halten. Grundlage ist mein berechtigtes Interesse an einem sicheren Betrieb (Art. 6 Abs. 1 lit. f DSGVO). Übermittlung in die USA: {transfer}",
        ],
      },
      {
        heading: "Dein Konto",
        paragraphs: [
          "Für ein Konto speichere ich deine E-Mail-Adresse, dein Passwort nur als Hash (nie im Klartext), den Zeitpunkt der Anlage und ob die E-Mail bestätigt ist. Wenn du dich anmeldest, bekommt dein Gerät ein Anmelde-Token; auf dem Server liegt davon nur ein Hash. Grundlage ist der Nutzungsvertrag (Art. 6 Abs. 1 lit. b DSGVO).",
          "Gespeichert wird das in einer Datenbank bei Upstash, Region: {region}. Das Anmelde-Token gilt ein Jahr. Der Bestätigungslink gilt 24 Stunden, der Link zum Zurücksetzen des Passworts eine Stunde und nur einmal. Ein Konto bleibt bestehen, bis du es in den Einstellungen löschst.",
        ],
      },
      {
        heading: "Dein Übungsverlauf",
        paragraphs: [
          "Dazu gehören Transkripte deiner Reden, Bewertungen, Berichte, XP und Serien sowie dein Tageswort, deine Tagesaufgabe und deine Tipp-Häkchen. Das liegt auf deinem Gerät. Sobald deine E-Mail bestätigt ist, wird es mit deinem Konto bei Upstash abgeglichen, damit es dir auf anderen Geräten zur Verfügung steht und nicht verloren geht. Grundlage ist der Nutzungsvertrag (Art. 6 Abs. 1 lit. b DSGVO). Es bleibt, bis du es löschst.",
        ],
      },
      {
        heading: "KI-Feedback über Anthropic",
        paragraphs: [
          "Für deinen Coaching-Bericht sende ich an Anthropic (USA), den Hersteller von Claude: den Text deines Transkripts, Titel und Text der Aufgabe, Kategorie, Schwierigkeit und Zielzeit, Dauer, Messwerte zu deinem Sprechen (zum Beispiel Tempo und Pausen) und kurze Angaben zu deinen letzten bis zu drei bewerteten Übungen (Titel, Punktzahl, Verbesserungshinweise). Dein Audio und deine E-Mail-Adresse gehen nicht an Anthropic. Fakundiae speichert diese Anfrage auf dem Server nicht.",
          "Grundlage ist der Nutzungsvertrag (Art. 6 Abs. 1 lit. b DSGVO). Übermittlung in die USA: {transfer} {anthropicKeep}",
          "Die Bewertung entsteht automatisiert. Sie hat keine rechtliche oder ähnlich erhebliche Wirkung für dich; es ist ein Übungshilfsmittel.",
        ],
      },
      {
        heading: "E-Mails",
        paragraphs: [
          "Bestätigungs-, Zurücksetzen- und Passwort-geändert-Mails versende ich über Resend (USA). Resend erhält dafür deine E-Mail-Adresse und den Inhalt der Mail. Grundlage ist der Nutzungsvertrag (Art. 6 Abs. 1 lit. b DSGVO). Übermittlung in die USA: {transfer} Werbe-Mails verschicke ich nicht.",
        ],
      },
      {
        heading: "Zahlung über Stripe",
        paragraphs: [
          "Fakundiae Pro bezahlst du über Stripe (Stripe Payments Europe, Ltd., Irland, mit der Muttergesellschaft Stripe, Inc., USA). Wenn du Pro startest, leitet dich die App auf eine Zahlungsseite von Stripe. Deine Zahlungsdaten gibst du dort direkt bei Stripe ein; ich sehe und speichere deine Kartendaten nie. Auf ihrer eigenen Seite setzt Stripe eigene Cookies ein, nach der Datenschutzerklärung von Stripe.",
          "Stripe erhält deine E-Mail-Adresse, die Angaben zum gewählten Abo und deine Zahlungsdaten. Bei mir werden die Stripe-Kundennummer, der Abo-Status (zum Beispiel Testphase oder aktiv), das Ende des laufenden Zeitraums und ob du gekündigt hast gespeichert, damit die App weiß, ob Pro für dich freigeschaltet ist; das liegt bei Upstash. Grundlage ist der Nutzungsvertrag (Art. 6 Abs. 1 lit. b DSGVO). Für Rechnungs- und Zahlungsdaten gelten gesetzliche Aufbewahrungspflichten (Art. 6 Abs. 1 lit. c DSGVO). Übermittlung in die USA: {transfer}",
          "Wenn du dein Konto löschst, wird ein laufendes Abo gekündigt und mein Eintrag zu deinem Abo gelöscht.",
        ],
      },
      {
        heading: "Mikrofon und Spracherkennung",
        paragraphs: [
          "Die App greift nur auf dein Mikrofon zu, wenn du es im Browser erlaubst und eine Aufnahme startest. Lautstärke und Tonhöhe werden auf deinem Gerät gemessen. Das Audio wird weder gespeichert noch an meinen Server gesendet.",
          "Für das Transkript nutzt die App die Spracherkennung deines Browsers. Dabei kann dein Browser Audio an seinen Anbieter senden (Chrome an Google, Safari an Apple), nach deren Datenschutzbestimmungen. Das passiert im Browser, nicht über Fakundiae, und ich erhalte kein Audio. Wo dein Browser das nicht anbietet, kannst du deine Antwort tippen.",
        ],
      },
      {
        heading: "Missbrauchsschutz",
        paragraphs: [
          "Damit niemand Passwörter durchprobiert oder den Mailversand und das KI-Feedback missbraucht, zählt der Server Anfragen kurz mit: Fehlversuche bei der Anmeldung pro E-Mail-Adresse und IP-Adresse (15 Minuten), versendete E-Mails (eine Stunde) und KI-Anfragen pro IP-Adresse (10 Minuten). Danach verfallen diese Zähler von selbst. Grundlage ist mein berechtigtes Interesse an Sicherheit und Kostenkontrolle (Art. 6 Abs. 1 lit. f DSGVO).",
        ],
      },
      {
        heading: "Speicher im Browser",
        paragraphs: [
          "Fakundiae setzt keine Cookies. Welche Einträge die App im Browser ablegt und warum, steht auf der Seite „Cookies“. Rechtsgrundlage ist § 25 Abs. 2 Nr. 2 TDDDG.",
        ],
      },
      {
        heading: "Wer Daten bekommt",
        paragraphs: [
          "Vercel (Hosting), Upstash (Datenbank), Resend (E-Mail), Anthropic (KI-Feedback) und Stripe (Zahlung) verarbeiten Daten in meinem Auftrag. {processors} Sonst gebe ich keine Daten weiter, außer ich bin gesetzlich dazu verpflichtet.",
        ],
      },
      {
        heading: "Deine Rechte",
        paragraphs: [
          "Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch gegen Verarbeitung auf Grundlage berechtigter Interessen (Art. 15 bis 21 DSGVO). Schreib mir dafür an {email}. Dein Konto und alles darin kannst du jederzeit selbst löschen: Einstellungen, „Daten zurücksetzen“.",
          "Du kannst dich bei einer Datenschutz-Aufsichtsbehörde beschweren, in Niedersachsen bei der Landesbeauftragten für den Datenschutz Niedersachsen, Prinzenstraße 5, 30159 Hannover.",
        ],
      },
      {
        heading: "Pflicht zur Angabe",
        paragraphs: [
          "Für ein Konto brauche ich deine E-Mail-Adresse und ein Passwort. Ohne sie kann ich dir das Konto und den Abgleich zwischen Geräten nicht anbieten.",
        ],
      },
      {
        heading: "Alter",
        paragraphs: ["Fakundiae ist für Personen ab {minAge} gedacht."],
      },
      {
        heading: "Änderungen",
        paragraphs: [
          "Ändert sich, was Fakundiae mit Daten tut, ändere ich diese Seite in derselben Änderung. Das Datum unten zeigt den Stand.",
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
          "{name}, {address}. Email: {email}.",
          "I have not appointed a data protection officer.",
        ],
      },
      {
        heading: "In short",
        paragraphs: [
          "Fakundiae uses no cookies, no advertising or analytics services and no scripts or fonts from third parties. Your audio is not stored. What you need for your account and your practice history is stored. For feedback, the text of your speech goes to Anthropic.",
        ],
      },
      {
        heading: "Visiting the website and hosting",
        paragraphs: [
          "The website and the app run at Vercel Inc. (USA). When you open them, Vercel processes technically necessary data, mainly your IP address, the time, the address requested and browser details (server log files), to deliver the page and keep it secure and stable. The basis is my legitimate interest in secure operation (Art. 6(1)(f) GDPR). Transfer to the USA: {transfer}",
        ],
      },
      {
        heading: "Your account",
        paragraphs: [
          "For an account I store your email address, your password only as a hash (never as plain text), when the account was created and whether the email is confirmed. When you sign in, your device receives a sign-in token; the server keeps only a hash of it. The basis is the contract of use (Art. 6(1)(b) GDPR).",
          "This is stored in a database at Upstash, region: {region}. The sign-in token is valid for one year. The confirmation link is valid for 24 hours, the password reset link for one hour and only once. An account stays until you delete it in Settings.",
        ],
      },
      {
        heading: "Your practice history",
        paragraphs: [
          "This covers transcripts of your speeches, scores, reports, XP and streaks, plus your word of the day, daily challenge and tip ticks. It lives on your device. Once your email is confirmed, it is synced with your account at Upstash, so it is available on your other devices and not lost. The basis is the contract of use (Art. 6(1)(b) GDPR). It stays until you delete it.",
        ],
      },
      {
        heading: "AI feedback through Anthropic",
        paragraphs: [
          "For your coaching report I send Anthropic (USA), the maker of Claude: the text of your transcript, the title and text of the prompt, category, difficulty and target length, duration, measurements of your delivery (for example pace and pauses) and short details of your last up to three scored takes (title, score, improvement notes). Your audio and your email address do not go to Anthropic. Fakundiae does not store this request on the server.",
          "The basis is the contract of use (Art. 6(1)(b) GDPR). Transfer to the USA: {transfer} {anthropicKeep}",
          "The scoring is automated. It has no legal or similarly significant effect on you; it is a practice aid.",
        ],
      },
      {
        heading: "Emails",
        paragraphs: [
          "I send confirmation, reset and password-changed emails through Resend (USA). For that, Resend receives your email address and the content of the email. The basis is the contract of use (Art. 6(1)(b) GDPR). Transfer to the USA: {transfer} I do not send marketing emails.",
        ],
      },
      {
        heading: "Payment through Stripe",
        paragraphs: [
          "You pay for Fakundiae Pro through Stripe (Stripe Payments Europe, Ltd., Ireland, part of Stripe, Inc., USA). When you start Pro, the app sends you to a payment page run by Stripe. You enter your payment details there, directly with Stripe; I never see or store your card details. Stripe sets its own cookies on its own page, under Stripe's privacy policy.",
          "Stripe receives your email address, details of the plan you chose and your payment details. I store the Stripe customer number, the subscription status (for example trial or active), the end of the current period and whether you have cancelled, so the app knows whether Pro is unlocked for you; this sits at Upstash. The basis is the contract of use (Art. 6(1)(b) GDPR). Invoice and payment data are subject to statutory retention duties (Art. 6(1)(c) GDPR). Transfer to the USA: {transfer}",
          "If you delete your account, a running subscription is cancelled and my record of your subscription is deleted.",
        ],
      },
      {
        heading: "Microphone and speech recognition",
        paragraphs: [
          "The app only uses your microphone when you allow it in your browser and start a recording. Volume and pitch are measured on your device. The audio is neither stored nor sent to my server.",
          "For the transcript the app uses your browser's speech recognition. Your browser may send audio to its provider for that (Chrome to Google, Safari to Apple), under their privacy terms. This happens in the browser, not through Fakundiae, and I receive no audio. Where your browser doesn't offer it, you can type your answer.",
        ],
      },
      {
        heading: "Abuse protection",
        paragraphs: [
          "So nobody can guess passwords or abuse email sending and AI feedback, the server briefly counts requests: failed sign-ins per email address and IP address (15 minutes), emails sent (one hour) and AI requests per IP address (10 minutes). These counters then expire on their own. The basis is my legitimate interest in security and cost control (Art. 6(1)(f) GDPR).",
        ],
      },
      {
        heading: "Browser storage",
        paragraphs: [
          "Fakundiae sets no cookies. Which entries the app keeps in your browser, and why, is on the “Cookies” page. The legal basis is § 25 (2) no. 2 TDDDG.",
        ],
      },
      {
        heading: "Who receives data",
        paragraphs: [
          "Vercel (hosting), Upstash (database), Resend (email), Anthropic (AI feedback) and Stripe (payment) process data on my behalf. {processors} I do not pass data on otherwise, unless I am legally required to.",
        ],
      },
      {
        heading: "Your rights",
        paragraphs: [
          "You have the right of access, rectification, erasure, restriction of processing, data portability and objection to processing based on legitimate interests (Art. 15 to 21 GDPR). Write to me at {email}. You can delete your account and everything in it yourself at any time: Settings, “Reset data”.",
          "You can complain to a data protection supervisory authority; in Lower Saxony that is the Landesbeauftragte für den Datenschutz Niedersachsen, Prinzenstraße 5, 30159 Hannover, Germany.",
        ],
      },
      {
        heading: "Required information",
        paragraphs: [
          "For an account I need your email address and a password. Without them I cannot offer the account or syncing between devices.",
        ],
      },
      {
        heading: "Age",
        paragraphs: ["Fakundiae is meant for people aged {minAge} and over."],
      },
      {
        heading: "Changes",
        paragraphs: [
          "If what Fakundiae does with data changes, I change this page in the same change. The date below shows the current version.",
        ],
      },
    ],
  },
};
