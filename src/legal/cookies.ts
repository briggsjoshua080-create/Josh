import type { LegalPage } from "./types";

/**
 * Cookie notice. Fakundiae sets no cookies; it stores a few entries in the
 * browser, all needed for the service the visitor asked for (§ 25 (2) no. 2
 * TDDDG), so no consent banner is built. Each key named here is pinned to the
 * code by tests/legal/legal.test.ts: add a key, and the test fails until it is
 * listed. `buildCookies(true)` adds the sentence about Stripe's payment page and is the one served.
 */
export function buildCookies(launched: boolean): LegalPage {
  return {
    de: {
      title: "Cookies und Browser-Speicher",
      sections: [
        {
          heading: "Überblick",
          paragraphs: [
            "Fakundiae setzt keine Cookies ein. Es erfolgt weder Tracking noch Werbung noch eine Reichweitenmessung, und es werden keine Skripte, Schriften oder Inhalte Dritter eingebunden. Ein Cookie-Banner ist deshalb nicht erforderlich.",
          ],
        },
        {
          heading: "Im Browser gespeicherte Einträge",
          paragraphs: [
            "Die Anwendung legt die folgenden Einträge auf Ihrem Gerät ab. Sie sind erforderlich, damit der von Ihnen ausdrücklich gewünschte Dienst funktioniert (§ 25 Abs. 2 Nr. 2 TDDDG).",
          ],
          items: [
            "fakundiae.account (localStorage): Ihre E-Mail-Adresse, Ihr Anmelde-Token und der Bestätigungsstatus der E-Mail-Adresse. Dient dazu, Sie angemeldet zu halten. Der Eintrag besteht bis zur Abmeldung oder zum Zurücksetzen Ihrer Daten; das Token ist höchstens ein Jahr gültig.",
            "fakundiae.pro (localStorage): der zuletzt vom Server gemeldete Status Ihres Pro-Abonnements (Tarif und Laufzeit), sofern Pro angeboten wird. Der Eintrag gehört zu Ihrem Konto und wird bei jedem Start erneut vom Server abgefragt.",
            "orato.lang (localStorage): Ihre Sprachauswahl. Der Eintrag besteht bis zum Zurücksetzen Ihrer Daten.",
            "fakundiae.takeDraft.v1 (localStorage): der Entwurf der laufenden Übung, damit bei einer Unterbrechung nichts verloren geht. Er wird gelöscht, sobald die Übung gespeichert oder verworfen wird.",
            "fakundiae.plan (localStorage): ob Ihr Pro-Abonnement läuft und bis wann, damit die App sofort und auch ohne Verbindung weiß, was freigeschaltet ist. Gilt höchstens sieben Tage ohne neue Prüfung; bleibt, bis Sie sich abmelden oder Ihre Daten zurücksetzen.",
            "fakundiae.tipRemovals (localStorage): die von Ihnen entfernten Tipp-Häkchen, damit der Abgleich zwischen Ihren Geräten korrekt ist.",
            "fakundiae.installNudgeDismissedAt (localStorage): der Zeitpunkt, zu dem Sie den Installationshinweis geschlossen haben.",
            "fakundiae.fromSite (sessionStorage): vermerkt, dass Sie über die Website gekommen sind. Der Eintrag endet mit dem Schließen des Tabs.",
            "Datenbank „orato“ (IndexedDB): Ihr Übungsverlauf mit Transkripten, Bewertungen und Fortschritt. Er verbleibt auf Ihrem Gerät, bis Sie Ihre Daten zurücksetzen.",
            "Service Worker und App-Cache: die Dateien der Anwendung (Code, Bilder, Schriften), damit Fakundiae schnell startet und sich selbst aktualisiert. Sie enthalten keine personenbezogenen Daten; Anfragen an den Server werden nicht zwischengespeichert.",
          ],
        },
        ...(launched
          ? [
              {
                heading: "Bezahlseite von Stripe",
                paragraphs: [
                  "Die Bezahlung von Pro erfolgt auf einer Seite von Stripe (checkout.stripe.com), die nicht zu Fakundiae gehört. Dort gelten die Cookie-Hinweise von Stripe. Auf den Seiten von Fakundiae werden dafür keine Skripte von Stripe geladen.",
                ],
              },
            ]
          : []),
        {
          heading: "Einwilligung",
          paragraphs: [
            "Eine Einwilligung ist nur für Speicherungen erforderlich, die nicht unbedingt notwendig sind, etwa zu Werbe- oder Analysezwecken. Die oben genannten Einträge dienen ausschließlich der Anmeldung, der Speicherung Ihrer Einstellungen und der Sicherung Ihres Verlaufs. Sollte künftig eine einwilligungspflichtige Technik eingesetzt werden, wird sie erst nach Ihrer Zustimmung geladen und diese Seite angepasst.",
          ],
        },
        {
          heading: "Löschung",
          paragraphs: [
            "In den Einstellungen löscht die Funktion „Daten zurücksetzen“ alle genannten Einträge auf Ihrem Gerät sowie Ihr Konto auf dem Server. Sie können die Einträge auch in den Einstellungen Ihres Browsers entfernen; Sie müssen sich dann erneut anmelden. Weitere Informationen zur Verarbeitung Ihrer Daten enthält die Datenschutzerklärung.",
          ],
        },
      ],
    },
    en: {
      title: "Cookies and browser storage",
      sections: [
        {
          heading: "Overview",
          paragraphs: [
            "Fakundiae does not use cookies. There is no tracking, no advertising and no audience measurement, and no scripts, fonts or content from third parties are embedded. A cookie banner is therefore not required.",
          ],
        },
        {
          heading: "Entries stored in your browser",
          paragraphs: [
            "The application keeps the following entries on your device. They are required for the service you expressly requested to function (§ 25 (2) no. 2 TDDDG).",
          ],
          items: [
            "fakundiae.account (localStorage): your email address, your sign-in token and the confirmation status of your email address. It keeps you signed in. The entry remains until you sign out or reset your data; the token is valid for one year at most.",
            "fakundiae.pro (localStorage): the most recent status of your Pro subscription (plan and term) reported by the server, where Pro is offered. The entry belongs to your account and is requested from the server again at every start.",
            "orato.lang (localStorage): your language selection. The entry remains until you reset your data.",
            "fakundiae.takeDraft.v1 (localStorage): the draft of the exercise in progress, so that nothing is lost if it is interrupted. It is deleted as soon as the exercise is saved or discarded.",
            "fakundiae.plan (localStorage): whether your Pro subscription is running and until when, so that the app knows at once, and offline, what is unlocked. Trusted for at most seven days without a new check; it stays until you log out or reset your data.",
            "fakundiae.tipRemovals (localStorage): the tip ticks you have removed, so that synchronisation between your devices is correct.",
            "fakundiae.installNudgeDismissedAt (localStorage): the time at which you closed the installation hint.",
            "fakundiae.fromSite (sessionStorage): records that you arrived through the website. The entry ends when you close the tab.",
            "Database “orato” (IndexedDB): your practice history with transcripts, scores and progress. It remains on your device until you reset your data.",
            "Service worker and app cache: the files of the application (code, images, fonts), so that Fakundiae starts quickly and updates itself. They contain no personal data; requests to the server are not cached.",
          ],
        },
        ...(launched
          ? [
              {
                heading: "Stripe payment page",
                paragraphs: [
                  "Payment for Pro takes place on a page operated by Stripe (checkout.stripe.com), which is not part of Fakundiae. Stripe’s own cookie notices apply there. No scripts from Stripe are loaded on the pages of Fakundiae for this purpose.",
                ],
              },
            ]
          : []),
        {
          heading: "Consent",
          paragraphs: [
            "Consent is required only for storage that is not strictly necessary, for example for advertising or analytics. The entries above serve exclusively to sign you in, to retain your settings and to back up your history. Should a technology requiring consent be introduced in the future, it will be loaded only after you have agreed, and this page will be updated.",
          ],
        },
        {
          heading: "Deletion",
          paragraphs: [
            "In Settings, the function “Reset data” deletes all of the entries listed on your device and your account on the server. You may also remove the entries in your browser’s settings; you will then need to sign in again. Further information on the processing of your data is provided in the privacy notice.",
          ],
        },
      ],
    },
  };
}

export const cookies: LegalPage = buildCookies(true);
