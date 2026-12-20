import type { LegalPage } from "./types";

/**
 * Cookie notice. Fakundiae sets no cookies; it stores a few things in the
 * browser, all needed for the service the visitor asked for (§ 25 (2) no. 2
 * TDDDG), so no consent banner is built. Each key named here is pinned to the
 * code by tests/legal/legal.test.ts: add a key, and the test fails until it is
 * listed.
 */
export const cookies: LegalPage = {
  de: {
    title: "Cookies und Browser-Speicher",
    sections: [
      {
        heading: "Kurz gesagt",
        paragraphs: [
          "Fakundiae setzt keine Cookies. Es gibt kein Tracking, keine Werbung, keine Analyse-Dienste und keine Skripte, Schriften oder Inhalte von Dritten. Deshalb gibt es auch keinen Cookie-Banner: Du musst nichts bestätigen.",
          "Eine Ausnahme liegt außerhalb von Fakundiae: Wenn du Pro bezahlst, öffnet sich die Zahlungsseite von Stripe. Sie gehört Stripe und setzt dort eigene Cookies, die für die sichere Zahlung nötig sind (siehe Datenschutzerklärung von Stripe).",
        ],
      },
      {
        heading: "Was im Browser gespeichert wird",
        paragraphs: [
          "Diese Einträge legt die App auf deinem Gerät ab. Sie sind nötig, damit der Dienst funktioniert, den du ausdrücklich nutzt (§ 25 Abs. 2 Nr. 2 TDDDG).",
        ],
        items: [
          "fakundiae.account (localStorage): deine E-Mail-Adresse, dein Anmelde-Token und ob die E-Mail bestätigt ist. Hält dich angemeldet. Bleibt, bis du dich abmeldest oder deine Daten zurücksetzt; das Token gilt höchstens ein Jahr.",
          "orato.lang (localStorage): deine Sprachwahl. Bleibt, bis du deine Daten zurücksetzt.",
          "fakundiae.takeDraft.v1 (localStorage): der Entwurf deiner laufenden Übung, damit nichts verloren geht, wenn die App unterbrochen wird. Wird gelöscht, sobald die Übung gespeichert oder verworfen ist.",
          "fakundiae.plan (localStorage): ob dein Pro-Abo läuft und bis wann, damit die App sofort und auch offline weiß, was freigeschaltet ist. Gilt höchstens sieben Tage ohne neue Prüfung; bleibt, bis du dich abmeldest oder deine Daten zurücksetzt.",
          "fakundiae.tipRemovals (localStorage): welche Tipp-Häkchen du entfernt hast, damit der Abgleich zwischen deinen Geräten stimmt.",
          "fakundiae.installNudgeDismissedAt (localStorage): wann du den Hinweis zum Installieren geschlossen hast, damit er nicht ständig wiederkommt.",
          "fakundiae.fromSite (sessionStorage): merkt sich, dass du über die Website kamst. Verschwindet, wenn du den Tab schließt.",
          "Datenbank „orato“ (IndexedDB): dein Übungsverlauf mit Transkripten, Bewertungen und Fortschritt. Liegt auf deinem Gerät, bis du deine Daten zurücksetzt.",
          "Service Worker und App-Cache: die App-Dateien (Code, Bilder, Schriften), damit Fakundiae schnell startet und sich selbst aktualisiert. Enthält keine persönlichen Daten. Anfragen an den Server werden nicht zwischengespeichert.",
        ],
      },
      {
        heading: "Warum kein Banner nötig ist",
        paragraphs: [
          "Eine Einwilligung brauchst du nur für Speicherungen, die nicht unbedingt erforderlich sind, zum Beispiel für Werbung oder Analyse. Die Einträge oben dienen allein dazu, dich anzumelden, deine Einstellungen zu behalten und deinen Verlauf zu sichern. Sobald Fakundiae etwas einsetzt, das eine Einwilligung braucht, kommt es erst nach deiner Zustimmung und diese Seite wird angepasst.",
        ],
      },
      {
        heading: "Alles löschen",
        paragraphs: [
          "In den Einstellungen löscht „Daten zurücksetzen“ alle diese Einträge auf deinem Gerät und dein Konto auf dem Server. Du kannst sie auch in den Einstellungen deines Browsers entfernen; dann musst du dich neu anmelden.",
          "Mehr dazu, was mit deinen Daten geschieht, steht in der Datenschutzerklärung.",
        ],
      },
    ],
  },
  en: {
    title: "Cookies and browser storage",
    sections: [
      {
        heading: "In short",
        paragraphs: [
          "Fakundiae sets no cookies. There is no tracking, no advertising, no analytics and no scripts, fonts or content from third parties. That is why there is no cookie banner: you have nothing to confirm.",
          "One exception lies outside Fakundiae: when you pay for Pro, Stripe's payment page opens. It belongs to Stripe and sets its own cookies there, which are needed for a secure payment (see Stripe's privacy policy).",
        ],
      },
      {
        heading: "What is stored in your browser",
        paragraphs: [
          "The app keeps these entries on your device. They are needed for the service you asked for to work (§ 25 (2) no. 2 TDDDG).",
        ],
        items: [
          "fakundiae.account (localStorage): your email address, your sign-in token and whether the email is confirmed. Keeps you signed in. Stays until you sign out or reset your data; the token is valid for one year at most.",
          "orato.lang (localStorage): your language choice. Stays until you reset your data.",
          "fakundiae.takeDraft.v1 (localStorage): the draft of the take in progress, so nothing is lost if the app is interrupted. Deleted once the take is saved or discarded.",
          "fakundiae.plan (localStorage): whether your Pro subscription is running and until when, so the app knows at once, and offline, what is unlocked. Trusted for at most seven days without a new check; stays until you log out or reset your data.",
          "fakundiae.tipRemovals (localStorage): which tip ticks you removed, so syncing between your devices is correct.",
          "fakundiae.installNudgeDismissedAt (localStorage): when you closed the install hint, so it doesn't keep coming back.",
          "fakundiae.fromSite (sessionStorage): remembers that you came through the website. Disappears when you close the tab.",
          "Database “orato” (IndexedDB): your practice history with transcripts, scores and progress. Stays on your device until you reset your data.",
          "Service worker and app cache: the app files (code, images, fonts), so Fakundiae starts fast and updates itself. Holds no personal data. Requests to the server are not cached.",
        ],
      },
      {
        heading: "Why no banner is needed",
        paragraphs: [
          "Consent is only needed for storage that is not strictly necessary, such as advertising or analytics. The entries above only sign you in, keep your settings and back up your history. If Fakundiae ever adds something that needs consent, it will load only after you agree and this page will be updated.",
        ],
      },
      {
        heading: "Delete everything",
        paragraphs: [
          "In Settings, “Reset data” deletes all of these entries on your device and your account on the server. You can also remove them in your browser's settings; you will then have to sign in again.",
          "More on what happens to your data is in the privacy notice.",
        ],
      },
    ],
  },
};
