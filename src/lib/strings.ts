import type { appStrings } from "./strings-app";

/**
 * UI copy, authored per-language (not machine-translated).
 * German uses the informal "du" — a coach, not a bureaucracy.
 *
 * Split in two so the first download stays small. This table holds only what
 * the signed-out pages show (sign-in, emailed links, legal pages, landing); the
 * copy for the app itself is in strings-app.ts, which the signed-in chunk
 * registers with i18n when it loads (see SignedInApp.tsx). A key a signed-out
 * page uses must live here: tests/lib/stringsSplit.test.ts checks that.
 */
export const strings = {
  scenarios: { en: "{n} scenarios", de: "{n} Szenarien" },

  // Session / recording
  ready: { en: "Ready when you are.", de: "Bereit, wenn du es bist." },
  discard: { en: "Discard", de: "Verwerfen" },
  listening: { en: "Listening…", de: "Ich höre zu…" },
  accountEmail: { en: "Email", de: "E-Mail" },
  accountPassword: { en: "Password", de: "Passwort" },
  accountSignOutUnsynced: {
    en: "Your latest changes couldn't be saved to your account yet. Signing out now would lose them. Connect to the internet and try again.",
    de: "Deine letzten Änderungen konnten noch nicht in deinem Konto gesichert werden. Wenn du dich jetzt abmeldest, gehen sie verloren. Verbinde dich mit dem Internet und versuch es erneut.",
  },
  accountErrBadEmail: {
    en: "That doesn't look like an email address. Check it for typos.",
    de: "Das sieht nicht nach einer E-Mail-Adresse aus. Prüf sie auf Tippfehler.",
  },
  accountErrBadPassword: {
    en: "The password needs at least 8 characters.",
    de: "Das Passwort braucht mindestens 8 Zeichen.",
  },
  accountErrWrongPassword: {
    en: "Wrong password for this email. Check it and try again.",
    de: "Falsches Passwort für diese E-Mail. Prüf es und versuch es erneut.",
  },
  accountErrTooMany: {
    en: "Too many wrong passwords. Wait 15 minutes, then try again.",
    de: "Zu viele falsche Passwörter. Warte 15 Minuten und versuch es dann erneut.",
  },
  accountErrOffline: {
    en: "You're offline. Connect to the internet and try again.",
    de: "Du bist offline. Verbinde dich mit dem Internet und versuch es erneut.",
  },
  accountForgot: { en: "Forgot password?", de: "Passwort vergessen?" },
  accountForgotIntro: {
    en: "Enter your email and we'll send you a link to choose a new password.",
    de: "Gib deine E-Mail ein, dann schicken wir dir einen Link, mit dem du ein neues Passwort wählst.",
  },
  accountForgotSend: { en: "Send reset link", de: "Link senden" },
  accountForgotSending: { en: "Sending…", de: "Wird gesendet…" },
  accountForgotSent: {
    en: "If {email} has an account, a link is on its way. It works for 1 hour. Check your spam folder too.",
    de: "Wenn für {email} ein Konto existiert, ist ein Link unterwegs. Er gilt 1 Stunde. Schau auch im Spam-Ordner nach.",
  },
  accountBackToSignIn: { en: "Back to sign in", de: "Zurück zur Anmeldung" },
  accountUnverifiedTitle: { en: "Check your inbox", de: "Schau in dein Postfach" },
  accountUnverifiedBody: {
    en: "We sent a confirmation link to {email}. Open it to start saving your progress to your account. Until then it stays on this device.",
    de: "Wir haben einen Bestätigungslink an {email} geschickt. Öffne ihn, damit dein Fortschritt in deinem Konto gesichert wird. Bis dahin bleibt er auf diesem Gerät.",
  },
  accountConfirmedCheck: { en: "I've confirmed it", de: "Ich habe bestätigt" },
  accountNotYet: {
    en: "Not confirmed yet. Open the link in the email, then try again.",
    de: "Noch nicht bestätigt. Öffne den Link in der E-Mail und versuch es dann erneut.",
  },
  accountResend: { en: "Send the email again", de: "E-Mail erneut senden" },
  accountResent: { en: "Sent again. It can take a minute to arrive.", de: "Erneut gesendet. Es kann eine Minute dauern." },
  accountMailFailed: {
    en: "The email couldn't be sent. Check the address, then use “Send the email again”.",
    de: "Die E-Mail konnte nicht gesendet werden. Prüf die Adresse und nutze dann „E-Mail erneut senden“.",
  },
  accountOtherEmail: { en: "Use a different email", de: "Andere E-Mail verwenden" },
  accountErrTooManyMails: {
    en: "Too many emails requested. Wait an hour, then try again.",
    de: "Zu viele E-Mails angefordert. Warte eine Stunde und versuch es dann erneut.",
  },
  accountErrBadLink: {
    en: "This link has expired or was already used. Go back and request a new one.",
    de: "Dieser Link ist abgelaufen oder wurde schon benutzt. Geh zurück und fordere einen neuen an.",
  },
  resetPageTitle: { en: "Choose a new password", de: "Neues Passwort wählen" },
  resetPageSub: {
    en: "Your progress stays exactly as it is. Only the password changes.",
    de: "Dein Fortschritt bleibt genau, wie er ist. Nur das Passwort ändert sich.",
  },
  resetPageNew: { en: "New password", de: "Neues Passwort" },
  resetPageHint: { en: "At least 8 characters.", de: "Mindestens 8 Zeichen." },
  resetPageSave: { en: "Save password", de: "Passwort speichern" },
  resetPageSaving: { en: "Saving…", de: "Wird gespeichert…" },
  resetPageDone: {
    en: "Password changed. You're signed in and your progress is syncing.",
    de: "Passwort geändert. Du bist angemeldet und dein Fortschritt wird synchronisiert.",
  },
  resetPageDoneOther: {
    en: "Password changed. This device is logged in to a different account, so log in again with your new password.",
    de: "Passwort geändert. Dieses Gerät ist mit einem anderen Konto angemeldet – melde dich mit deinem neuen Passwort erneut an.",
  },
  resetPageNoLink: {
    en: "This page needs the link from your email. Go back and choose “Forgot password?” to get a new one.",
    de: "Diese Seite braucht den Link aus deiner E-Mail. Geh zurück und wähle „Passwort vergessen?“, um einen neuen zu bekommen.",
  },
  confirmPageTitle: { en: "Confirming your email", de: "E-Mail wird bestätigt" },
  confirmPageDone: {
    en: "Email confirmed. Your progress is now saved to your account.",
    de: "E-Mail bestätigt. Dein Fortschritt wird jetzt in deinem Konto gesichert.",
  },
  goToApp: { en: "Open the app", de: "App öffnen" },
  // Log-in screen
  authContinueEmail: { en: "Continue with email", de: "Weiter mit E-Mail" },
  authContinue: { en: "Continue", de: "Weiter" },
  authChecking: { en: "One moment…", de: "Einen Moment…" },
  authBack: { en: "Back", de: "Zurück" },
  authLogIn: { en: "Log in", de: "Anmelden" },
  authLoggingIn: { en: "Logging in…", de: "Anmeldung läuft…" },
  authCreate: { en: "Create account", de: "Konto erstellen" },
  authCreating: { en: "Creating account…", de: "Konto wird erstellt…" },
  passwordShow: { en: "Show password", de: "Passwort anzeigen" },
  passwordHide: { en: "Hide password", de: "Passwort verbergen" },
  authChange: { en: "Change", de: "Ändern" },
  authRepeatPassword: { en: "Repeat password", de: "Passwort wiederholen" },
  authPasswordsDiffer: {
    en: "The two passwords don't match. Type the same one twice.",
    de: "Die beiden Passwörter stimmen nicht überein. Gib zweimal dasselbe ein.",
  },
  authNewHint: {
    en: "New here. Choose a password of at least 8 characters.",
    de: "Neu hier. Wähle ein Passwort mit mindestens 8 Zeichen.",
  },
  authConsent: {
    en: "By creating an account you agree to the {terms} and the {privacy}.",
    de: "Mit dem Erstellen eines Kontos stimmst du den {terms} und der {privacy} zu.",
  },
  authDevNote: {
    en: "Use at your own risk. Fakundiae is still in development.",
    de: "Nutzung auf eigene Gefahr. Fakundiae befindet sich noch in der Entwicklung.",
  },
  legalTerms: { en: "Terms of use", de: "Nutzungsbedingungen" },
  legalPrivacy: { en: "Privacy notice", de: "Datenschutzerklärung" },
  legalBack: { en: "Back", de: "Zurück" },
  legalShortVersion: {
    en: "This is the short version. The full text follows before the official launch.",
    de: "Das ist die Kurzfassung. Der vollständige Text folgt vor dem offiziellen Start.",
  },
  termsTitle: { en: "Terms of use", de: "Nutzungsbedingungen" },
  termsRisk: { en: "Use at your own risk", de: "Nutzung auf eigene Gefahr" },
  termsRiskBody: {
    en: "Fakundiae is provided as it is, without any guarantee. You use it at your own risk. As far as the law allows, we are not liable for losses that come from using it.",
    de: "Fakundiae wird so bereitgestellt, wie es ist, ohne jede Gewähr. Du nutzt es auf eigene Gefahr. Soweit das Gesetz es erlaubt, haften wir nicht für Schäden, die aus der Nutzung entstehen.",
  },
  termsDev: { en: "Still in development", de: "Noch in Entwicklung" },
  termsDevBody: {
    en: "Fakundiae is still being built. Features can change, break or disappear, and accounts and saved progress can be lost or reset. Don't rely on it for anything important.",
    de: "Fakundiae wird noch gebaut. Funktionen können sich ändern, ausfallen oder verschwinden, und Konten und gespeicherter Fortschritt können verloren gehen oder zurückgesetzt werden. Verlass dich nicht darauf, wenn es um etwas Wichtiges geht.",
  },
  termsCoach: { en: "The coaching is automated", de: "Das Coaching ist automatisiert" },
  termsCoachBody: {
    en: "Feedback and scores come from software and can be wrong. They are practice aids, not professional advice.",
    de: "Feedback und Bewertungen stammen von einer Software und können falsch sein. Sie sind Übungshilfen, keine professionelle Beratung.",
  },
  termsFair: { en: "Fair use", de: "Faire Nutzung" },
  termsFairBody: {
    en: "Use the app only for yourself and keep your password private. Don't try to break it or to reach other people's accounts.",
    de: "Nutze die App nur für dich selbst und halte dein Passwort geheim. Versuche nicht, sie zu stören oder an fremde Konten zu kommen.",
  },
  privacyTitle: { en: "Privacy notice", de: "Datenschutzerklärung" },
  privacyStored: { en: "What we store", de: "Was wir speichern" },
  privacyStoredBody: {
    en: "Your email address, your password (only as a scrambled one-way hash, never as text), and your practice history: transcripts, scores, XP and streaks. We do not keep your audio.",
    de: "Deine E-Mail-Adresse, dein Passwort (nur als verschlüsselter Hash, nie im Klartext) und deinen Übungsverlauf: Transkripte, Bewertungen, XP und Serien. Dein Audio speichern wir nicht.",
  },
  privacyShared: { en: "Who else sees it", de: "Wer es sonst sieht" },
  privacySharedBody: {
    en: "To write your coaching report, the text of a transcript is sent to Anthropic, the maker of Claude. Your account data is kept with our database host, and emails are sent through Resend. Your browser's speech recognition may send audio to its own provider (Chrome uses Google).",
    de: "Für deinen Coaching-Bericht wird der Text eines Transkripts an Anthropic, den Hersteller von Claude, gesendet. Deine Kontodaten liegen bei unserem Datenbank-Anbieter, und E-Mails verschicken wir über Resend. Die Spracherkennung deines Browsers sendet Audio eventuell an ihren eigenen Anbieter (Chrome nutzt Google).",
  },
  privacyDelete: { en: "Deleting your data", de: "Deine Daten löschen" },
  privacyDeleteBody: {
    en: "In Settings, “Reset data” deletes your account and everything saved in it, on this device and on the server.",
    de: "In den Einstellungen löscht „Daten zurücksetzen“ dein Konto und alles darin Gespeicherte, auf diesem Gerät und auf dem Server.",
  },
  accountErrServer: {
    en: "Sign-in isn't working right now. Your progress is still on this device; try again later.",
    de: "Die Anmeldung funktioniert gerade nicht. Dein Fortschritt ist weiter auf diesem Gerät – versuch es später erneut.",
  },

  // Misc
  minutes: { en: "min", de: "Min." },
  seconds: { en: "s", de: "s" },
  loading: { en: "Setting the stage…", de: "Die Bühne wird bereitet…" },
  // Shown on the landing page too (its phone scenes draw the real rings).
  scoreRingLabel: { en: "{n} out of 100, grade {g}", de: "{n} von 100, Note {g}" },
  zoneWarmup: { en: "Warming up", de: "Warmlaufen" },
  zoneBuilding: { en: "Building", de: "Im Aufbau" },
  zoneIdeal: { en: "Ideal window", de: "Ideales Fenster" },
  zoneWrapUp: { en: "Wrap up", de: "Zum Schluss kommen" },
  zoneOver: { en: "Over time", de: "Überzogen" },
} as const;

/** Every key: the signed-out table above plus the app's (strings-app.ts). */
export type StringKey = keyof typeof strings | keyof typeof appStrings;

/** A per-language list of interchangeable phrasings for one coaching line. */
export interface CoachingVariants {
  en: readonly string[];
  de: readonly string[];
}

/**
 * Deterministic delivery-coaching copy used by deliveryCoaching() in
 * lib/feedback.ts. Kept apart from `strings` (which t() indexes as single
 * values): each "improve" line carries 2–3 rotating variants per language so
 * repeat users don't read identical advice every session. All variants of a
 * key must stay true to the same measurement — same advice, fresh wording.
 */
export const coachingCopy = {
  feedbackPaceSlowImprove: {
    en: [
      "Add forward drive and stop letting the last words of each sentence trail off.",
      "Pick up the tempo a notch — finish every sentence with the same energy you started it with.",
      "Tighten your delivery: shorter sentences, firmer endings, no fading out.",
    ],
    de: [
      "Nimm mehr Zug nach vorn und lass die letzten Wörter jedes Satzes nicht ausklingen.",
      "Zieh das Tempo eine Stufe an — beende jeden Satz mit derselben Energie, mit der du ihn begonnen hast.",
      "Straffe deinen Vortrag: kürzere Sätze, feste Endungen, kein Verklingen.",
    ],
  },
  feedbackPaceFastImprove: {
    en: [
      "Plant a deliberate pause before your key points so they land.",
      "Slow down for the sentences that matter — give your audience a beat to catch up.",
      "Breathe at the full stops: a short pause after each point makes fast speech feel controlled.",
    ],
    de: [
      "Setze bewusste Pausen vor deinen Kernaussagen, damit sie landen können.",
      "Werde bei den wichtigen Sätzen langsamer — gib deinem Publikum einen Moment zum Mitkommen.",
      "Atme an den Satzenden: Eine kurze Pause nach jedem Punkt macht schnelles Sprechen kontrolliert.",
    ],
  },
  feedbackPaceGoodImprove: {
    en: [
      "Hold this tempo, but slow down just before your most important line.",
      "Keep this pace — and take it down half a step right before your core message.",
      "Your tempo carries; use it deliberately by easing off just ahead of the line that matters most.",
    ],
    de: [
      "Halte das Tempo, aber verlangsame kurz vor deiner wichtigsten Zeile.",
      "Bleib bei diesem Tempo — und nimm es kurz vor deiner Kernbotschaft eine halbe Stufe zurück.",
      "Dein Tempo trägt; setz es gezielt ein, indem du vor deiner wichtigsten Aussage leicht abbremst.",
    ],
  },
  feedbackFillersGoodImprove: {
    en: [
      "Keep this — your fillers are already rare. Own the silent pauses.",
      "Stay the course: fillers are rare, so practice holding the silence a beat longer.",
      "Your filler discipline holds — now let the pauses stretch a touch for extra weight.",
    ],
    de: [
      "Bleib so — deine Füllwörter sind bereits selten. Halte die Pausen bewusst.",
      "Bleib auf Kurs: Füllwörter sind selten — übe jetzt, die Stille einen Schlag länger zu halten.",
      "Deine Füllwort-Disziplin sitzt — lass die Pausen nun etwas länger stehen, das gibt Gewicht.",
    ],
  },
  feedbackFillersHighImprove: {
    en: [
      "Consciously replace each “um” with one silent beat instead of a sound.",
      "When you feel an “um” coming, close your mouth and let the pause do the work.",
      "Trade every filler for a breath: pause, inhale, then continue with the next word.",
    ],
    de: [
      "Ersetze bewusst jedes „äh“ durch eine stille Sekunde statt eines Lauts.",
      "Wenn du ein „äh“ kommen spürst: Mund zu und die Pause arbeiten lassen.",
      "Tausche jedes Füllwort gegen einen Atemzug: Pause, einatmen, dann mit dem nächsten Wort weiter.",
    ],
  },
  feedbackFluencyGoodImprove: {
    en: [
      "Your flow holds — keep it as you stretch the length tomorrow.",
      "Fluency is solid; raise the bar by speaking 30 seconds longer at the same quality.",
      "The flow is there — now protect it while you tackle a harder prompt.",
    ],
    de: [
      "Dein Redefluss steht — halte ihn, wenn du morgen die Länge steigerst.",
      "Der Redefluss sitzt; leg die Latte höher und sprich 30 Sekunden länger in derselben Qualität.",
      "Der Fluss ist da — schütze ihn jetzt, während du dir eine schwerere Aufgabe vornimmst.",
    ],
  },
  feedbackFluencyLowImprove: {
    en: [
      "When you trip: kill the sentence, take a breath, restart the whole sentence.",
      "After a stumble, don't patch mid-sentence — pause briefly and start the sentence again cleanly.",
      "Recover deliberately: stop, one calm breath, then deliver the full sentence from the top.",
    ],
    de: [
      "Wenn du dich verhaspelst: Satz abbrechen, kurz atmen, den ganzen Satz neu.",
      "Nach einem Stolperer nicht mitten im Satz flicken — kurz innehalten und den Satz sauber neu beginnen.",
      "Fang dich bewusst: stoppen, ein ruhiger Atemzug, dann den ganzen Satz von vorn.",
    ],
  },
} as const satisfies Record<string, CoachingVariants>;
