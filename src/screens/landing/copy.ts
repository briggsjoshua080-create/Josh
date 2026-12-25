import type { Lang } from "@/lib/types";

/**
 * Landing-page copy, written per language (German is not a translation).
 * Kept out of lib/strings.ts so it ships in the landing chunk only, not in
 * the app every signed-in user downloads.
 */
const en = {
  metaTitle: "Fakundiae: daily speech training with a candid coach",
  signIn: "Sign in",
  openApp: "Open app",
  getApp: "Get the app",
  heroTitle: "Speak so people lean in.",
  heroBody:
    "One speaking challenge a day. You talk, Fakundiae listens, and the coach tells you what worked, what didn’t, and how to say it better.",
  heroNote: "Free. English and German.",
  heroNotePro: "Free to start. English and German.",
  faqPro: { q: "Is it free?", a: "The daily challenge and the feedback are free. Pro adds all scenarios, the library and swapping your daily challenge for €5 a month or €50 a year." },
  withdraw: "Withdraw from contract here",

  scenesTitle: "Five minutes a day, out loud",
  scenes: [
    {
      title: "A new challenge every morning",
      body: "Each day brings one prompt and one word to work in. The first three weeks are short impromptu rounds that get harder each week. After that, all 248 scenarios are in play.",
    },
    {
      title: "Talk. It writes along.",
      body: "Press record and speak. Your words appear as you say them, and a ring shows when you’ve hit the right length.",
    },
  ],

  // Phone mockup content
  mockDay: "Day 4",
  mockChallenge: "Today’s challenge",
  mockScenario: "Impromptu — What’s underrated in modern life?",
  mockPrompt:
    "Something ordinary that deserves more credit than it gets. Make us notice it the way you do.",
  mockWordLabel: "Word of the day",
  mockWord: "eloquent",
  mockStart: "Take the stage",
  mockRecording: "Recording",
  mockTranscript:
    "So, um, I think a walk without your phone is really underrated. You basically notice things you’ve walked past for years.",
  mockYouSaid: "You said",
  mockSaid: "So, um, I think a walk without your phone is really underrated.",
  mockBetter: "Say it like this",
  mockRewrite: "Leave your phone at home and take a walk. You’ll see a street you’ve passed a thousand times.",

  // The feedback tour: one phone, the whole feedback screen, driven by scrolling.
  tourTitle: "Then the coach answers",
  tour: [
    {
      title: "A score that means something",
      body: "Pace, filler words and pauses are counted on your phone. The coach grades the rest against one fixed rubric, so a 78 today means the same as a 78 next month. Underneath: how today compares with your last five sessions.",
    },
    {
      title: "Eleven skills, one shape",
      body: "Clarity, structure, pace, fluency, voice and six more, drawn as one profile. Your strengths push outward. The dent shows you what to work on next.",
    },
    {
      title: "Measured against last time",
      body: "The dashed outline is your previous session. Every skill shows how far it moved, so you see what one day of practice changed: fluency up 8, pace down 3.",
    },
    {
      title: "And against your own average",
      body: "On the Progress tab, the outline becomes your average across every session. One lucky day can’t fool it. When the shape grows past it, you have really improved.",
    },
    {
      title: "It remembers what it told you",
      body: "The coach checks whether last session’s advice showed up this time, names what you did well and gives you two things to work on. Not ten. Two.",
    },
    {
      title: "Your sentence, said better",
      body: "The coach quotes what you actually said and shows you a stronger way to say it. You get your own line back, rewritten, instead of advice like “be more confident”.",
    },
  ],
  tourProgress: "Step {n} of {k}",
  axes: ["Pace", "Fluency", "Confidence", "Voice", "Clarity", "Message", "Structure", "Concise", "Power", "Engage", "Audience"],
  fbTrend: "6 above your last 5 sessions",
  fbWpm: "wpm",
  fbWords: "words",
  fbFillers: "fillers",
  fbProfile: "This session’s profile",
  fbProfileAll: "Speaking profile",
  fbLegendNow: "This session",
  fbLegendPrev: "Previous",
  fbLegendAvg: "Your average",
  fbDetailName: "Fluency",
  fbVsPrev: "vs last session",
  fbVsAvg: "vs your average",
  fbDetailNote: "Two fillers in 41 seconds, down from seven. Keep pausing instead of filling.",
  fbSinceTitle: "Since last time",
  fbSince: "Last time you rushed the ending. Today you slowed down and landed it.",
  fbWellTitle: "What you did well",
  fbWellPoint: "A picture people can see",
  fbWellDetail: "“Things you’ve walked past for years” puts the listener on that street.",
  fbFixTitle: "Two things to work on",
  fbFixes: [
    { issue: "A filler before the first word", action: "Take a breath instead of saying “so, um”." },
    { issue: "Hedging", action: "Drop “I think”. The listener already knows it’s your view." },
  ],
  fbBetterTitle: "Say it better",


  insideTitle: "What’s inside",
  inside: [
    { n: "248", title: "Speaking scenarios", body: "Pitches, job interviews, toasts, debates, difficult conversations, crisis statements and TED-style talks, in 10 categories." },
    { n: "100", title: "Impromptu prompts", body: "No preparation, no notes. The fastest way to stop saying “um”." },
    { n: "1", title: "Word a day", body: "With meaning, pronunciation and an example. Use it in your recording and the coach notices." },
    { n: "2", title: "Languages, both native", body: "Every prompt, every filler-word list and every piece of feedback is written for English and for German." },
  ],

  installTitle: "Install it in under a minute",
  installBody:
    "Fakundiae is a web app. There’s no app store and nothing to pay for: you add it to your Home Screen and it opens like any other app.",
  installOther: "On a different device?",
  tabIos: "iPhone",
  tabAndroid: "Android",
  tabDesktop: "Computer",
  installed: "Fakundiae is already installed on this device. Sign in to continue.",

  inAppIosTitle: "First, open this page in Safari",
  inAppIosBody: "You’re in a social app’s built-in browser, and it can’t install apps.",
  inAppAndroidTitle: "First, open this page in Chrome",
  inAppAndroidBody: "You’re in a social app’s built-in browser, and it can’t install apps.",
  openChrome: "Open in Chrome",
  copyLink: "Copy link",
  copied: "Link copied",
  inAppIosSteps: [
    "Tap ••• or the share icon in the corner of the screen.",
    "Choose “Open in browser” or “Open in Safari”.",
    "Then follow the iPhone steps below.",
  ],
  inAppAndroidSteps: [
    "Tap “Open in Chrome” above. If nothing happens, tap ⋮ in the corner and choose “Open in browser”.",
    "Then follow the Android steps below.",
  ],
  iosBrowserNote: "Works in Safari, Chrome and other iPhone browsers.",
  iosSteps: [
    "Tap the share icon. In Safari it sits in the bar at the bottom, in Chrome next to the address.",
    "Scroll down and tap “Add to Home Screen”.",
    "Tap “Add”. Fakundiae now sits on your Home Screen.",
  ],
  androidInstall: "Install Fakundiae",
  androidSteps: [
    "Tap ⋮ in the top-right corner of Chrome.",
    "Tap “Install app” or “Add to Home screen”.",
    "Confirm with “Install”. Fakundiae now sits with your other apps.",
  ],
  desktopInstall: "Install on this computer",
  desktopBody: "In Chrome or Edge, click the install icon at the right end of the address bar.",
  afterInstall: "Then open Fakundiae from your Home Screen and create your account.",
  orBrowser: "Prefer to try it in the browser first?",
  continueBrowser: "Continue in the browser",

  faqTitle: "Questions",
  faq: [
    { q: "Is it free?", a: "Yes. There’s no subscription, and nothing stops working after a week." },
    { q: "Do I need an account?", a: "Yes, an email address and a password. That’s what keeps your history and streak when you switch phones." },
    { q: "Are my recordings stored?", a: "No. Your audio is never saved. To write your feedback, the text of what you said is sent to Anthropic, the maker of Claude. Your scores and transcripts are kept with your account, and you can delete everything in Settings." },
    { q: "Which phones work?", a: "Any recent iPhone or Android phone, and computers too. Live transcription needs Safari, Chrome or Edge. In other browsers you can type your answer instead." },
    { q: "Why isn’t it in the App Store?", a: "It doesn’t need to be. As a web app it installs in seconds, updates itself and takes up almost no space." },
  ],

  imprint: "Legal notice",
  terms: "Terms",
  cancel: "Cancel contracts here",
  privacy: "Privacy",
  cookies: "Cookies",
  legalNav: "Legal",
  langSwitch: "Deutsch",
  langSwitchLabel: "Auf Deutsch lesen",
};

export type LandingCopy = typeof en;

const de: LandingCopy = {
  metaTitle: "Fakundiae: tägliches Sprechtraining mit ehrlichem Coach",
  signIn: "Anmelden",
  openApp: "Zur App",
  getApp: "App holen",
  heroTitle: "Sprich so, dass man dir zuhört.",
  heroBody:
    "Jeden Tag eine Sprechaufgabe. Du redest, Fakundiae hört zu, und der Coach sagt dir, was saß, was nicht und wie du es besser sagst.",
  heroNote: "Kostenlos. Auf Deutsch und Englisch.",
  heroNotePro: "Kostenlos starten. Auf Deutsch und Englisch.",
  faqPro: { q: "Kostet es etwas?", a: "Tagesaufgabe und Feedback sind kostenlos. Pro bringt alle Szenarien, die Bibliothek und den Tausch der Tagesaufgabe für 5 € im Monat oder 50 € im Jahr." },
  withdraw: "Vertrag widerrufen",

  scenesTitle: "Fünf Minuten am Tag, laut",
  scenes: [
    {
      title: "Jeden Morgen eine neue Aufgabe",
      body: "Jeden Tag gibt es eine Aufgabe und ein Wort zum Einbauen. In den ersten drei Wochen sind es kurze Stegreif-Runden, die jede Woche schwerer werden. Danach stehen alle 248 Szenarien offen.",
    },
    {
      title: "Du sprichst. Es schreibt mit.",
      body: "Tippe auf Aufnahme und leg los. Deine Worte erscheinen, während du sprichst, und ein Ring zeigt dir, wann die Länge passt.",
    },
  ],

  mockDay: "Tag 4",
  mockChallenge: "Heutige Aufgabe",
  mockScenario: "Stegreif — Was wird im modernen Leben unterschätzt?",
  mockPrompt:
    "Etwas Alltägliches, das mehr Anerkennung verdient, als es bekommt. Lass es uns so sehen, wie du es siehst.",
  mockWordLabel: "Wort des Tages",
  mockWord: "prägnant",
  mockStart: "Auf die Bühne",
  mockRecording: "Aufnahme",
  mockTranscript:
    "Also, äh, ich finde, ein Spaziergang ohne Handy wird echt unterschätzt. Man sieht halt Dinge, an denen man jahrelang vorbeigelaufen ist.",
  mockYouSaid: "Du hast gesagt",
  mockSaid: "Also, äh, ich finde, ein Spaziergang ohne Handy wird echt unterschätzt.",
  mockBetter: "Sag es so",
  mockRewrite: "Lass das Handy zu Hause und geh spazieren. Du siehst eine Straße, an der du tausendmal vorbeigegangen bist.",

  tourTitle: "Dann ist der Coach dran",
  tour: [
    {
      title: "Eine Zahl, auf die du dich verlassen kannst",
      body: "Tempo, Füllwörter und Pausen zählt dein Handy. Den Rest bewertet der Coach nach festen Kriterien, eine 78 heute heißt also dasselbe wie nächsten Monat. Darunter: wo du gegenüber deinen letzten fünf Übungen stehst.",
    },
    {
      title: "Elf Fähigkeiten, eine Form",
      body: "Klarheit, Aufbau, Tempo, Redefluss, Stimme und sechs weitere, gezeichnet als ein Profil. Stärken ragen nach außen, die Delle zeigt, woran du als Nächstes arbeitest.",
    },
    {
      title: "Im Vergleich zum letzten Mal",
      body: "Die gestrichelte Linie ist deine letzte Übung. Bei jeder Fähigkeit siehst du, wie weit sie sich bewegt hat: Redefluss plus 8, Tempo minus 3.",
    },
    {
      title: "Und zu deinem Durchschnitt",
      body: "Im Fortschritt-Tab wird die Linie zu deinem Schnitt über alle Übungen. Ein Glückstag täuscht ihn nicht. Wächst die Form darüber hinaus, bist du wirklich besser geworden.",
    },
    {
      title: "Er weiß noch, was er dir gesagt hat",
      body: "Der Coach prüft, ob sein Tipp vom letzten Mal angekommen ist, nennt, was gut war, und gibt dir zwei Dinge zum Üben. Nicht zehn. Zwei.",
    },
    {
      title: "Dein Satz, nur besser",
      body: "Der Coach zitiert, was du wirklich gesagt hast, und zeigt dir, wie es stärker klingt. Statt Tipps wie „sei selbstbewusster“ bekommst du deinen eigenen Satz zurück, neu formuliert.",
    },
  ],
  tourProgress: "Schritt {n} von {k}",
  axes: ["Tempo", "Fluss", "Souverän", "Stimme", "Klarheit", "Botschaft", "Struktur", "Prägnanz", "Kraft", "Wirkung", "Publikum"],
  fbTrend: "6 über deinen letzten 5 Übungen",
  fbWpm: "W/min",
  fbWords: "Wörter",
  fbFillers: "Füllwörter",
  fbProfile: "Profil dieser Übung",
  fbProfileAll: "Sprechprofil",
  fbLegendNow: "Diese Übung",
  fbLegendPrev: "Davor",
  fbLegendAvg: "Dein Durchschnitt",
  fbDetailName: "Redefluss",
  fbVsPrev: "ggü. letzter Übung",
  fbVsAvg: "ggü. deinem Durchschnitt",
  fbDetailNote: "Zwei Füllwörter in 41 Sekunden, letztes Mal waren es sieben. Lieber Pause als „äh“.",
  fbSinceTitle: "Seit dem letzten Mal",
  fbSince: "Letztes Mal hast du das Ende gehetzt. Heute warst du ruhiger und hast es sauber abgeschlossen.",
  fbWellTitle: "Was du gut gemacht hast",
  fbWellPoint: "Ein Bild, das man vor sich sieht",
  fbWellDetail: "„Dinge, an denen man jahrelang vorbeigelaufen ist“ stellt den Zuhörer auf diese Straße.",
  fbFixTitle: "Zwei Dinge zum Üben",
  fbFixes: [
    { issue: "Füllwort vor dem ersten Satz", action: "Atme ein, statt „also, äh“ zu sagen." },
    { issue: "Abschwächen", action: "Lass „ich finde“ weg. Man weiß ohnehin, dass es deine Meinung ist." },
  ],
  fbBetterTitle: "Sag es besser",


  insideTitle: "Was drin ist",
  inside: [
    { n: "248", title: "Sprechszenarien", body: "Pitches, Vorstellungsgespräche, Tischreden, Debatten, schwierige Gespräche, Krisenstatements und TED-Talks, in 10 Kategorien." },
    { n: "100", title: "Stegreif-Aufgaben", body: "Ohne Vorbereitung und ohne Zettel. So gewöhnst du dir das „äh“ am schnellsten ab." },
    { n: "1", title: "Wort am Tag", body: "Mit Bedeutung, Aussprache und Beispiel. Bau es in deine Aufnahme ein, der Coach merkt es." },
    { n: "2", title: "Sprachen, beide muttersprachlich", body: "Jede Aufgabe, jede Füllwortliste und jedes Feedback ist für Deutsch und für Englisch eigens geschrieben." },
  ],

  installTitle: "In unter einer Minute installiert",
  installBody:
    "Fakundiae ist eine Web-App. Kein App Store, nichts zu bezahlen: Du legst sie auf deinen Home-Bildschirm und sie öffnet sich wie jede andere App.",
  installOther: "Anderes Gerät?",
  tabIos: "iPhone",
  tabAndroid: "Android",
  tabDesktop: "Computer",
  installed: "Fakundiae ist auf diesem Gerät schon installiert. Melde dich an, um weiterzumachen.",

  inAppIosTitle: "Öffne diese Seite zuerst in Safari",
  inAppIosBody: "Du bist im Browser einer Social-App, und der kann keine Apps installieren.",
  inAppAndroidTitle: "Öffne diese Seite zuerst in Chrome",
  inAppAndroidBody: "Du bist im Browser einer Social-App, und der kann keine Apps installieren.",
  openChrome: "In Chrome öffnen",
  copyLink: "Link kopieren",
  copied: "Link kopiert",
  inAppIosSteps: [
    "Tippe in der Ecke auf ••• oder auf das Teilen-Symbol.",
    "Wähle „Im Browser öffnen“ oder „In Safari öffnen“.",
    "Dann weiter mit den iPhone-Schritten unten.",
  ],
  inAppAndroidSteps: [
    "Tippe oben auf „In Chrome öffnen“. Passiert nichts, tippe in der Ecke auf ⋮ und wähle „Im Browser öffnen“.",
    "Dann weiter mit den Android-Schritten unten.",
  ],
  iosBrowserNote: "Klappt in Safari, Chrome und anderen iPhone-Browsern.",
  iosSteps: [
    "Tippe auf das Teilen-Symbol. In Safari ist es unten in der Leiste, in Chrome neben der Adresse.",
    "Scrolle nach unten und tippe auf „Zum Home-Bildschirm“.",
    "Tippe auf „Hinzufügen“. Fertig, Fakundiae liegt auf deinem Home-Bildschirm.",
  ],
  androidInstall: "Fakundiae installieren",
  androidSteps: [
    "Tippe oben rechts in Chrome auf ⋮.",
    "Tippe auf „App installieren“ oder „Zum Startbildschirm hinzufügen“.",
    "Bestätige mit „Installieren“. Fertig, Fakundiae liegt bei deinen Apps.",
  ],
  desktopInstall: "Auf diesem Computer installieren",
  desktopBody: "Klicke in Chrome oder Edge auf das Installieren-Symbol rechts in der Adressleiste.",
  afterInstall: "Dann öffne Fakundiae vom Home-Bildschirm und leg dein Konto an.",
  orBrowser: "Lieber erst im Browser ausprobieren?",
  continueBrowser: "Im Browser weiter",

  faqTitle: "Fragen",
  faq: [
    { q: "Kostet es etwas?", a: "Nein. Es gibt kein Abo, und nach einer Woche hört auch nichts auf zu funktionieren." },
    { q: "Brauche ich ein Konto?", a: "Ja, eine E-Mail-Adresse und ein Passwort. So bleiben Verlauf und Serie erhalten, wenn du das Handy wechselst." },
    { q: "Werden meine Aufnahmen gespeichert?", a: "Nein, dein Audio wird nie gespeichert. Für dein Feedback geht der Text deiner Antwort an Anthropic, den Hersteller von Claude. Bewertungen und Transkripte liegen in deinem Konto, und du kannst alles in den Einstellungen löschen." },
    { q: "Welche Handys gehen?", a: "Jedes aktuelle iPhone oder Android-Handy, auch Computer. Die Live-Mitschrift braucht Safari, Chrome oder Edge. In anderen Browsern tippst du deine Antwort stattdessen." },
    { q: "Warum ist sie nicht im App Store?", a: "Muss sie nicht. Als Web-App ist sie in Sekunden installiert, aktualisiert sich selbst und braucht kaum Speicher." },
  ],

  imprint: "Impressum",
  terms: "Nutzungsbedingungen",
  cancel: "Verträge hier kündigen",
  privacy: "Datenschutz",
  cookies: "Cookies",
  legalNav: "Rechtliches",
  langSwitch: "English",
  langSwitchLabel: "Read in English",
};

export const LANDING_COPY: Record<Lang, LandingCopy> = { en, de };
