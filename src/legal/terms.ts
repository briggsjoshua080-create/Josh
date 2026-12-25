import type { LegalPage, LegalSection } from "./types.js";

/**
 * Allgemeine Geschäftsbedingungen (German law). They are written ahead of the
 * Pro subscription (5/50 EUR, 48-hour trial, sold through Stripe), so the text
 * does not have to change when payment is built. `buildTerms(false)` is the
 * free-only wording. The prices come from owner.ts PRO_PRICES;
 * tests/legal/legal.test.ts pins them. The liability
 * clause and the withdrawal notice follow the statutory model wording and
 * should be confirmed by a lawyer before Pro goes on sale.
 */
export function buildTerms(launched: boolean): LegalPage {
  const deProBlock: LegalSection[] = [
    {
      heading: "Vertragsgegenstand und Leistungsumfang von Pro",
      paragraphs: [
        "Die Tagesaufgabe und das KI-Feedback stehen kostenlos zur Verfügung. Fakundiae Pro ist ein entgeltliches Abonnement, das zusätzlich alle Szenarien, die Bibliothek und die freie Wahl der Tagesaufgabe freischaltet.",
      ],
    },
    {
      heading: "Vertragsschluss",
      paragraphs: [
        "Die Darstellung der Tarife ist kein verbindliches Angebot. Mit dem Klick auf „Zahlungspflichtig bestellen“ und dem anschließenden Abschluss auf der Bezahlseite von Stripe geben Sie ein verbindliches Angebot zum Abschluss eines Pro-Abonnements ab. Der Vertrag kommt zustande, wenn der Anbieter Pro für Ihr Konto freischaltet; hierüber erhalten Sie eine Bestätigung per E-Mail. Eingabefehler können Sie bis zum Absenden im Bestellformular berichtigen. Diese Bedingungen können Sie jederzeit unter {termsUrl} abrufen und ausdrucken. Pro kann nur erwerben, wer mindestens {minAgePaid} Jahre alt ist.",
      ],
    },
    {
      heading: "Preise, Laufzeit und Verlängerung",
      paragraphs: [
        "Pro kostet {priceMonthly} pro Monat oder {priceYearly} pro Jahr. {vatNote?}",
        "Neue Abonnentinnen und Abonnenten erhalten einmalig eine kostenlose Testphase von {trialDays} Tagen. Nach Ablauf der Testphase wird das gewählte Entgelt fällig und über Stripe automatisch von dem von Ihnen hinterlegten Zahlungsmittel eingezogen. Vor Ablauf der Testphase erinnern wir Sie per E-Mail. Wenn Sie vor Ablauf der Testphase kündigen, entstehen keine Kosten.",
        "Das Abonnement verlängert sich nach Ablauf des gewählten Zeitraums (ein Monat bzw. ein Jahr) jeweils um denselben Zeitraum, sofern Sie nicht vorher kündigen. Schlägt eine Zahlung fehl, wird sie erneut versucht; bleibt sie erfolglos, endet Pro. Preiserhöhungen für laufende Verträge bedürfen Ihrer Zustimmung; neue Preise gelten nur für neue Verträge.",
      ],
    },
    {
      heading: "Kündigung",
      paragraphs: [
        "Sie können Ihr Abonnement jederzeit mit Wirkung zum Ende des bezahlten Zeitraums kündigen. Pro steht Ihnen bis dahin weiter zur Verfügung. Hierfür steht die Schaltfläche „Verträge hier kündigen“ zur Verfügung, die auf jeder Seite von Fakundiae erreichbar ist ({cancelUrl}). Eine Anmeldung ist dafür nicht erforderlich. Der Eingang Ihrer Kündigung wird Ihnen unmittelbar mit Datum, Uhrzeit und Beendigungszeitpunkt per E-Mail bestätigt. Das Recht zur außerordentlichen Kündigung aus wichtigem Grund bleibt unberührt.",
      ],
    },
    {
      heading: "Widerrufsbelehrung",
      paragraphs: [
        "Widerrufsrecht: Sie haben das Recht, binnen vierzehn Tagen ohne Angabe von Gründen diesen Vertrag zu widerrufen. Die Widerrufsfrist beträgt vierzehn Tage ab dem Tag des Vertragsabschlusses.",
        "Um Ihr Widerrufsrecht auszuüben, müssen Sie uns ({provider}, E-Mail: {email}) mittels einer eindeutigen Erklärung, z. B. eines mit der Post versandten Briefes oder einer E-Mail, über Ihren Entschluss, diesen Vertrag zu widerrufen, informieren. Sie können dafür das untenstehende Muster-Widerrufsformular verwenden, das jedoch nicht vorgeschrieben ist. Zur Wahrung der Widerrufsfrist reicht es aus, dass Sie die Mitteilung über die Ausübung des Widerrufsrechts vor Ablauf der Widerrufsfrist absenden.",
        "Sie können Ihr Widerrufsrecht auch online ausüben: über die Schaltfläche „Vertrag widerrufen“ auf jeder Seite von Fakundiae ({withdrawUrl}). Machen Sie davon Gebrauch, so übermitteln wir Ihnen unverzüglich per E-Mail eine Empfangsbestätigung mit dem Inhalt Ihrer Widerrufserklärung sowie Datum und Uhrzeit ihres Eingangs.",
        "Telefonisch erreichen Sie uns unter {phone}.",
        "Folgen des Widerrufs: Wenn Sie diesen Vertrag widerrufen, haben wir Ihnen alle Zahlungen, die wir von Ihnen erhalten haben, unverzüglich und spätestens binnen vierzehn Tagen ab dem Tag zurückzuzahlen, an dem die Mitteilung über Ihren Widerruf bei uns eingegangen ist. Für diese Rückzahlung verwenden wir dasselbe Zahlungsmittel, das Sie bei der ursprünglichen Transaktion eingesetzt haben. Haben Sie verlangt, dass die Dienstleistung während der Widerrufsfrist beginnen soll, so haben Sie uns einen angemessenen Betrag zu zahlen, der dem Anteil der bis zu dem Zeitpunkt, zu dem Sie uns von der Ausübung des Widerrufsrechts hinsichtlich dieses Vertrags unterrichten, bereits erbrachten Dienstleistungen im Vergleich zum Gesamtumfang der im Vertrag vorgesehenen Dienstleistungen entspricht.",
      ],
    },
    {
      heading: "Muster-Widerrufsformular",
      paragraphs: [
        "Wenn Sie den Vertrag widerrufen wollen, füllen Sie bitte dieses Formular aus und senden Sie es zurück.",
      ],
      items: [
        "An {provider}, E-Mail: {email}:",
        "Hiermit widerrufe(n) ich/wir (*) den von mir/uns (*) abgeschlossenen Vertrag über den Bezug des Abonnements Fakundiae Pro.",
        "Bestellt am (*) / erhalten am (*):",
        "Name des/der Verbraucher(s):",
        "Anschrift des/der Verbraucher(s):",
        "Unterschrift des/der Verbraucher(s) (nur bei Mitteilung auf Papier):",
        "Datum:",
        "(*) Unzutreffendes streichen.",
      ],
    },
  ];

  const enProBlock: LegalSection[] = [
    {
      heading: "Subject matter and scope of Pro",
      paragraphs: [
        "The daily challenge and the AI feedback are available free of charge. Fakundiae Pro is a paid subscription that additionally unlocks all scenarios, the library and free choice of the daily challenge.",
      ],
    },
    {
      heading: "Formation of the contract",
      paragraphs: [
        "The presentation of the plans is not a binding offer. By clicking “Order with obligation to pay” and then completing the order on Stripe’s payment page, you submit a binding offer to enter into a Pro subscription. The contract is formed when the Provider activates Pro for your account; you will receive a confirmation by email. You may correct input errors in the order form until you submit it. You may retrieve and print these terms at any time at {termsUrl}. Only persons aged {minAgePaid} or over may purchase Pro.",
      ],
    },
    {
      heading: "Prices, term and renewal",
      paragraphs: [
        "Pro costs {priceMonthly} per month or {priceYearly} per year. {vatNote?}",
        "New subscribers receive a one-time free trial period of {trialDays} days. When the trial ends, the selected fee becomes due and is collected automatically through Stripe from the payment method you have provided. We will remind you by email before the trial ends. If you cancel before the trial ends, no charge arises.",
        "The subscription renews after the selected period (one month or one year) for the same period, unless you cancel beforehand. If a payment fails, it will be attempted again; if it remains unsuccessful, Pro ends. Price increases for ongoing contracts require your consent; new prices apply only to new contracts.",
      ],
    },
    {
      heading: "Cancellation",
      paragraphs: [
        "You may cancel your subscription at any time with effect from the end of the paid period. Pro remains available to you until then. The button “Cancel contracts here” (German: “Verträge hier kündigen”), which can be reached from every page of Fakundiae ({cancelUrl}), is provided for this purpose. Signing in is not required. Receipt of your cancellation is confirmed to you immediately by email, stating the date, the time and the end of the contract. The right to terminate for good cause remains unaffected.",
      ],
    },
    {
      heading: "Notice of the right of withdrawal",
      paragraphs: [
        "Right of withdrawal: You have the right to withdraw from this contract within fourteen days without giving any reason. The withdrawal period is fourteen days from the day of the conclusion of the contract.",
        "To exercise your right of withdrawal, you must inform us ({provider}, email: {email}) of your decision to withdraw from this contract by an unequivocal statement, for example a letter sent by post or an email. You may use the model withdrawal form below, but it is not obligatory. To meet the withdrawal deadline, it is sufficient to send your communication concerning the exercise of the right of withdrawal before the withdrawal period has expired.",
        "You may also exercise your right of withdrawal online: use the button “Withdraw from contract here” (German: “Vertrag widerrufen”) on every page of Fakundiae ({withdrawUrl}). If you do, we will send you without delay by email an acknowledgement of receipt stating the content of your withdrawal and the date and time it was received.",
        "You can reach us by telephone on {phone}.",
        "Effects of withdrawal: If you withdraw from this contract, we shall reimburse all payments received from you without undue delay and in any event not later than fourteen days from the day on which we are informed of your decision to withdraw. We will carry out the reimbursement using the same means of payment you used for the initial transaction. If you requested that the service begin during the withdrawal period, you shall pay us a reasonable amount corresponding to the proportion of the services already provided up to the time you informed us of your withdrawal, in comparison with the full coverage of the services provided for in the contract.",
      ],
    },
    {
      heading: "Model withdrawal form",
      paragraphs: ["If you wish to withdraw from the contract, please complete and return this form."],
      items: [
        "To {provider}, email: {email}:",
        "I/We (*) hereby give notice that I/We (*) withdraw from my/our (*) contract for the subscription Fakundiae Pro.",
        "Ordered on (*) / received on (*):",
        "Name of consumer(s):",
        "Address of consumer(s):",
        "Signature of consumer(s) (only if this form is notified on paper):",
        "Date:",
        "(*) Delete as appropriate.",
      ],
    },
  ];

  return {
    de: {
      title: "Allgemeine Geschäftsbedingungen",
      sections: [
        {
          heading: "Geltungsbereich und Anbieter",
          paragraphs: [
            "Diese Bedingungen gelten für die Nutzung der Website und der Anwendung Fakundiae unter fakundiae.com. Anbieter ist {provider} (nachfolgend „der Anbieter“; siehe Impressum). Es gilt das Recht der Bundesrepublik Deutschland. Zwingende Verbraucherschutzvorschriften des Staates, in dem Sie Ihren gewöhnlichen Aufenthalt haben, bleiben unberührt.",
          ],
        },
        {
          heading: "Leistungsbeschreibung",
          paragraphs: [
            "Fakundiae ist eine Anwendung zum Üben des freien Sprechens: tägliche Sprechaufgaben auf Englisch und Deutsch sowie automatisiertes KI-Feedback zu Ihren Beiträgen. Die Anwendung befindet sich in der Weiterentwicklung. Funktionen können sich ändern, vorübergehend nicht verfügbar sein oder entfallen.",
          ],
        },
        ...(launched
          ? deProBlock
          : [
              {
                heading: "Entgelt",
                paragraphs: [
                  "Die Nutzung ist derzeit kostenlos. Eine Zahlungspflicht entsteht nur, wenn Sie sie ausdrücklich bestätigen.",
                ],
              },
            ]),
        {
          heading: "Nutzerkonto",
          paragraphs: [
            "Für die Nutzung benötigen Sie ein Konto mit einer E-Mail-Adresse und einem Passwort. Sie müssen mindestens {minAge} Jahre alt sein. Bitte geben Sie nur eine Adresse an, zu deren Nutzung Sie berechtigt sind, und halten Sie Ihr Passwort geheim. Das Konto ist nur für Ihre persönliche Nutzung bestimmt. Sie können es jederzeit in den Einstellungen unter „Daten zurücksetzen“ löschen; dabei werden Ihr Konto und Ihr Verlauf auf dem Server gelöscht.",
          ],
        },
        {
          heading: "Automatisiertes Feedback",
          paragraphs: [
            "Feedback und Bewertungen werden durch Software erzeugt und können fehlerhaft sein. Sie dienen ausschließlich als Übungshilfe und stellen keine fachliche Beratung dar. Ein Lernerfolg wird nicht zugesichert.",
          ],
        },
        {
          heading: "Pflichten der Nutzer",
          paragraphs: [
            "Sie verpflichten sich, Fakundiae ausschließlich für eigene Zwecke zu nutzen, den Betrieb nicht zu stören oder zu überlasten, nicht auf fremde Konten zuzugreifen und keine automatisierte Nutzung in größerem Umfang vorzunehmen. Rechtswidrige Inhalte dürfen nicht gesprochen oder eingegeben werden. Die von Ihnen gesprochenen oder eingegebenen Inhalte werden zur Auswertung verarbeitet, wie in der Datenschutzerklärung beschrieben; weitergehende Nutzungsrechte an Ihren Inhalten beansprucht der Anbieter nicht.",
          ],
        },
        {
          heading: "Mängel und Haftung",
          paragraphs: [
            "Die gesetzlichen Rechte bei Mängeln digitaler Produkte (§§ 327 ff. BGB) bleiben unberührt. Der Anbieter haftet unbeschränkt bei Vorsatz und grober Fahrlässigkeit, bei der Verletzung von Leben, Körper oder Gesundheit sowie nach dem Produkthaftungsgesetz. Bei leicht fahrlässiger Verletzung wesentlicher Vertragspflichten, also solcher Pflichten, deren Erfüllung die ordnungsgemäße Durchführung des Vertrags überhaupt erst ermöglicht und auf deren Einhaltung Sie regelmäßig vertrauen dürfen, ist die Haftung auf den vorhersehbaren, vertragstypischen Schaden begrenzt. Im Übrigen ist die Haftung für leichte Fahrlässigkeit ausgeschlossen. Für den Verlust von Daten haftet der Anbieter nur insoweit, als Sie ihn nicht durch regelmäßige Sicherung hätten vermeiden können.",
          ],
        },
        {
          heading: "Änderungen und Beendigung",
          paragraphs: [
            "Der Anbieter kann diese Bedingungen ändern, wenn sich die Anwendung oder die Rechtslage ändert. Wesentliche Änderungen werden Ihnen vorab in der Anwendung oder per E-Mail mitgeteilt. Der Anbieter kann Fakundiae einstellen; in diesem Fall werden Sie, soweit möglich, vorab informiert.",
          ],
        },
      ],
    },
    en: {
      title: "General terms and conditions",
      sections: [
        {
          heading: "Scope and Provider",
          paragraphs: [
            "These terms apply to the use of the website and the application Fakundiae at fakundiae.com. The provider is {provider} (hereinafter “the Provider”; see the legal notice). The law of the Federal Republic of Germany applies. Mandatory consumer protection provisions of the country in which you habitually reside remain unaffected.",
          ],
        },
        {
          heading: "Description of the service",
          paragraphs: [
            "Fakundiae is an application for practising free speaking: daily speaking challenges in English and German and automated AI feedback on your contributions. The application is under continuing development. Features may change, be temporarily unavailable or be discontinued.",
          ],
        },
        ...(launched
          ? enProBlock
          : [
              {
                heading: "Fees",
                paragraphs: [
                  "Use is currently free of charge. An obligation to pay arises only if you expressly confirm it.",
                ],
              },
            ]),
        {
          heading: "User account",
          paragraphs: [
            "Use requires an account with an email address and a password. You must be at least {minAge} years old. Please provide only an address that you are entitled to use, and keep your password confidential. The account is intended for your personal use only. You may delete it at any time in Settings under “Reset data”; this deletes your account and your history on the server.",
          ],
        },
        {
          heading: "Automated feedback",
          paragraphs: [
            "Feedback and scores are generated by software and may be inaccurate. They serve solely as a practice aid and do not constitute professional advice. No learning outcome is guaranteed.",
          ],
        },
        {
          heading: "User obligations",
          paragraphs: [
            "You undertake to use Fakundiae for your own purposes only, not to disrupt or overload its operation, not to access other persons’ accounts and not to use it by automated means on a larger scale. Unlawful content must not be spoken or entered. The content you speak or enter is processed for evaluation as described in the privacy notice; the Provider claims no further rights of use in your content.",
          ],
        },
        {
          heading: "Defects and liability",
          paragraphs: [
            "Statutory rights in respect of defects in digital products (§§ 327 et seq. BGB) remain unaffected. The Provider is liable without limitation for intent and gross negligence, for injury to life, body or health, and under the Product Liability Act. In the event of a slightly negligent breach of essential contractual obligations, meaning obligations whose fulfilment makes proper performance of the contract possible in the first place and on which you may regularly rely, liability is limited to the foreseeable damage typical for this type of contract. Otherwise, liability for slight negligence is excluded. The Provider is liable for loss of data only to the extent that you could not have avoided it by regular backups.",
          ],
        },
        {
          heading: "Changes and termination",
          paragraphs: [
            "The Provider may amend these terms if the application or the legal situation changes. Material changes will be notified to you in advance in the application or by email. The Provider may discontinue Fakundiae; in that case you will be informed in advance where possible.",
          ],
        },
      ],
    },
  };
}

/** The terms as served: they already state the Pro subscription, so nothing needs rewriting at launch. */
export const terms: LegalPage = buildTerms(true);
