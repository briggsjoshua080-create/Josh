import type { LegalPage } from "./types";

/**
 * Terms of use (German law). The app sells one thing, Fakundiae Pro, through
 * Stripe (server/billing.ts); the prices and the trial length here must match
 * lib/pro.ts, the Stripe prices and server/billing.ts (legal-pages rule 5). The
 * liability clause is standard German wording and the withdrawal notice is an
 * open placeholder: a lawyer should confirm both.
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
          "Tagesaufgabe und Feedback sind kostenlos. Fakundiae Pro schaltet zusätzlich alle Szenarien, die Bibliothek und die Wahl deiner Tagesaufgabe frei.",
          "Pro kostet 5 € im Monat oder 40 € im Jahr. Welche Steuern enthalten sind, siehst du vor der Zahlung auf der Bezahlseite. Die ersten 7 Tage sind gratis (einmal pro Person). Danach zieht Stripe den Betrag automatisch ein, und das Abo verlängert sich um den gewählten Zeitraum, bis du kündigst. Bezahlen musst du nur, wenn du es auf der Bezahlseite ausdrücklich bestätigst.",
          "Du kündigst jederzeit in den Einstellungen unter „Abo verwalten“. Pro läuft dann bis zum Ende des bezahlten Zeitraums. Wer in der Testphase kündigt, zahlt nichts. Bevor du dein Konto löschst, musst du ein laufendes Abo beenden. Preise für künftige Zeiträume kann ich ändern; das kündige ich vorher an.",
          "{withdrawal}",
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
          "The daily challenge and feedback are free. Fakundiae Pro also unlocks every scenario, the library and choosing your own daily challenge.",
          "Pro costs €5 a month or €40 a year. Which taxes are included is shown on the payment page before you pay. The first 7 days are free (once per person). After that Stripe charges the amount automatically, and the subscription renews for the period you chose until you cancel. You only pay if you expressly confirm it on the payment page.",
          "You cancel at any time in Settings under “Manage subscription”. Pro then runs until the end of the period you have paid for. If you cancel during the trial, you pay nothing. You must end a running subscription before you delete your account. I may change prices for future periods; I will announce that beforehand.",
          "{withdrawal}",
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
