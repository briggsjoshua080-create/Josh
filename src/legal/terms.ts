import type { LegalPage } from "./types";

/**
 * Terms of use (German law): the free service and Fakundiae Pro, a Stripe
 * subscription (server/billing.ts). The prices and the 48-hour trial here must
 * match the Stripe prices and TRIAL_DAYS in server/billing.ts. The liability,
 * withdrawal and subscription clauses are standard German wording that a
 * lawyer should confirm before the first real payment.
 */
export const terms: LegalPage = {
  de: {
    title: "Nutzungsbedingungen",
    sections: [
      {
        heading: "Wer anbietet und wofür das gilt",
        paragraphs: [
          "Fakundiae wird angeboten von {name}, {address} (siehe Impressum). Diese Bedingungen gelten für die Website und die App fakundiae.com. Es gilt deutsches Recht.",
        ],
      },
      {
        heading: "Was Fakundiae ist",
        paragraphs: [
          "Eine Übungs-App für freies Sprechen: tägliche Sprechaufgaben auf Englisch und Deutsch und ein automatisches KI-Feedback zu deinen Reden. Die App ist noch in Entwicklung. Funktionen können sich ändern, ausfallen oder wegfallen.",
        ],
      },
      {
        heading: "Kostenlos und Pro",
        paragraphs: [
          "Kostenlos nutzt du den Heute-Bereich mit der Tagesaufgabe und das einfache Feedback. Fakundiae Pro schaltet zusätzlich alle Szenarien, die Techniken-Bibliothek, das erweiterte Feedback und das Wechseln der Tagesaufgabe frei.",
          "Pro kostet 5 € im Monat oder 50 € im Jahr. Das sind Endpreise. Bezahlen musst du nur, wenn du es auf der Zahlungsseite ausdrücklich bestätigst.",
          "Wer Pro zum ersten Mal startet, bekommt die ersten 48 Stunden gratis. Dafür gibst du beim Start eine Zahlungsmethode an. Kündigst du nicht vor Ablauf der 48 Stunden, beginnt das bezahlte Abo automatisch und der erste Betrag wird abgebucht.",
          "Das Abo verlängert sich danach jeden Monat oder jedes Jahr um denselben Zeitraum, bis du kündigst. Du kannst jederzeit kündigen, in den Einstellungen unter „Abo verwalten“. Du behältst Pro dann bis zum Ende des bezahlten Zeitraums. Bereits bezahlte Zeiträume werden nicht anteilig erstattet, außer das Gesetz verlangt es.",
          "Die Zahlung läuft über Stripe (siehe Datenschutzerklärung). Rechnungen bekommst du per E-Mail von Stripe. Schlägt eine Zahlung fehl, versucht Stripe es erneut; bleibt sie aus, endet Pro.",
        ],
      },
      {
        heading: "Widerrufsrecht",
        paragraphs: [
          "Als Verbraucher kannst du den Vertrag über Pro innerhalb von 14 Tagen ohne Angabe von Gründen widerrufen. Die Frist beginnt mit dem Vertragsschluss, also mit dem Start von Pro. Schreib dazu eine eindeutige Erklärung an {email}.",
          "Verlangst du ausdrücklich, dass Pro schon vor Ablauf der Frist beginnt, musst du bei einem Widerruf den Betrag für die bis dahin genutzte Zeit zahlen. Das Widerrufsrecht erlischt bei einem Vertrag über digitale Leistungen vorzeitig, wenn ich vollständig geleistet habe, nachdem du ausdrücklich zugestimmt und bestätigt hast, dass du dein Widerrufsrecht dadurch verlierst.",
        ],
      },
      {
        heading: "Dein Konto",
        paragraphs: [
          "Du brauchst eine E-Mail-Adresse und ein Passwort und musst mindestens {minAge} sein. Gib nur eine Adresse an, die dir gehört, und halte dein Passwort geheim. Ein Konto ist nur für dich. Du kannst es jederzeit in den Einstellungen löschen („Daten zurücksetzen“); dabei werden dein Konto und dein Verlauf auf dem Server gelöscht.",
        ],
      },
      {
        heading: "Das Coaching ist automatisiert",
        paragraphs: [
          "Feedback und Bewertungen stammen von einer Software und können falsch sein. Sie sind Übungshilfen und keine professionelle Beratung. Eine Garantie auf Lernerfolg gibt es nicht.",
        ],
      },
      {
        heading: "Was du nicht tun darfst",
        paragraphs: [
          "Nutze Fakundiae nur für dich selbst. Versuche nicht, die App zu stören, zu überlasten oder an fremde Konten zu kommen, und nutze sie nicht automatisiert in großem Umfang. Sprich oder tippe keine rechtswidrigen Inhalte. Was du sprichst oder tippst, wird zur Auswertung verarbeitet, wie in der Datenschutzerklärung beschrieben; mehr Rechte an deinen Inhalten brauche ich nicht.",
        ],
      },
      {
        heading: "Haftung",
        paragraphs: [
          "Ich hafte unbeschränkt bei Vorsatz und grober Fahrlässigkeit, bei Verletzung von Leben, Körper oder Gesundheit und nach dem Produkthaftungsgesetz. Bei leichter Fahrlässigkeit hafte ich nur für die Verletzung wesentlicher Vertragspflichten, und dann nur für den vorhersehbaren, typischen Schaden. Ansonsten ist die Haftung ausgeschlossen. Für den Verlust von Daten hafte ich nur, soweit du ihn nicht durch regelmäßige Sicherung vermeiden konntest. Zwingende gesetzliche Rechte bleiben unberührt.",
        ],
      },
      {
        heading: "Änderungen und Ende",
        paragraphs: [
          "Ich kann diese Bedingungen ändern, wenn sich die App oder das Recht ändert. Wesentliche Änderungen kündige ich vorher in der App oder per E-Mail an. Ich kann Fakundiae auch einstellen; dann informiere ich dich vorher, soweit möglich.",
          "Zwingende Verbraucherschutzvorschriften deines Wohnsitzlandes bleiben unberührt.",
        ],
      },
    ],
  },
  en: {
    title: "Terms of use",
    sections: [
      {
        heading: "Who offers it and what this covers",
        paragraphs: [
          "Fakundiae is offered by {name}, {address} (see the legal notice). These terms cover the website and the app at fakundiae.com. German law applies.",
        ],
      },
      {
        heading: "What Fakundiae is",
        paragraphs: [
          "A practice app for speaking freely: daily speaking challenges in English and German and automatic AI feedback on your speeches. The app is still in development. Features can change, break or disappear.",
        ],
      },
      {
        heading: "Free and Pro",
        paragraphs: [
          "For free you get the Today section with the daily challenge and the simple feedback. Fakundiae Pro also unlocks all scenarios, the technique library, the extended feedback and swapping your daily challenge.",
          "Pro costs €5 a month or €50 a year. These are final prices. You only pay if you expressly confirm it on the payment page.",
          "Whoever starts Pro for the first time gets the first 48 hours free. For that you give a payment method when you start. If you don't cancel before the 48 hours end, the paid subscription starts automatically and the first payment is taken.",
          "After that the subscription renews every month or every year for the same period until you cancel. You can cancel at any time, in Settings under “Manage subscription”. You then keep Pro until the end of the paid period. Periods already paid are not refunded pro rata unless the law requires it.",
          "Payment runs through Stripe (see the privacy notice). Stripe emails you the invoices. If a payment fails, Stripe tries again; if it stays unpaid, Pro ends.",
        ],
      },
      {
        heading: "Right of withdrawal",
        paragraphs: [
          "As a consumer you can withdraw from the contract for Pro within 14 days without giving a reason. The period starts when the contract is made, that is, when Pro starts. To do so, send a clear statement to {email}.",
          "If you expressly ask for Pro to start before the period ends, you must pay for the time you used if you withdraw. For a contract for digital services the right of withdrawal ends early once I have fully performed, after you expressly agreed and confirmed that you lose your right of withdrawal as a result.",
        ],
      },
      {
        heading: "Your account",
        paragraphs: [
          "You need an email address and a password and must be at least {minAge}. Only give an address that is yours and keep your password private. An account is for you alone. You can delete it at any time in Settings (“Reset data”); that deletes your account and your history on the server.",
        ],
      },
      {
        heading: "The coaching is automated",
        paragraphs: [
          "Feedback and scores come from software and can be wrong. They are practice aids, not professional advice. There is no guarantee that you will improve.",
        ],
      },
      {
        heading: "What you must not do",
        paragraphs: [
          "Use Fakundiae for yourself only. Don't try to disrupt or overload the app or to reach other people's accounts, and don't use it in bulk by automated means. Don't say or type unlawful content. What you say or type is processed to score it, as described in the privacy notice; I need no further rights to your content.",
        ],
      },
      {
        heading: "Liability",
        paragraphs: [
          "I am liable without limit for intent and gross negligence, for injury to life, body or health, and under the Product Liability Act. For slight negligence I am liable only for breach of essential contractual duties, and then only for the foreseeable, typical damage. Otherwise liability is excluded. I am liable for loss of data only to the extent you could not have avoided it by backing up regularly. Mandatory statutory rights remain unaffected.",
        ],
      },
      {
        heading: "Changes and ending",
        paragraphs: [
          "I may change these terms when the app or the law changes. I will announce material changes beforehand in the app or by email. I may also discontinue Fakundiae; I will tell you beforehand where possible.",
          "Mandatory consumer protection rules of your country of residence remain unaffected.",
        ],
      },
    ],
  },
};
