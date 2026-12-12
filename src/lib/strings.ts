/**
 * UI copy, authored per-language (not machine-translated).
 * German uses the informal "du" — a coach, not a bureaucracy.
 */
export const strings = {
  // App shell
  navToday: { en: "Today", de: "Heute" },
  navScenarios: { en: "Scenarios", de: "Szenarien" },
  navLibrary: { en: "Library", de: "Bibliothek" },
  navProgress: { en: "Progress", de: "Fortschritt" },
  navSettings: { en: "Settings", de: "Einstellungen" },
  navMain: { en: "Main", de: "Hauptmenü" },
  backLabel: { en: "Back", de: "Zurück" },
  todoBadge: { en: "to do", de: "offen" },
  // Route names announced on navigation (see AppShell) — the two screens that
  // have no tab of their own still need to say where you have landed.
  routeSession: { en: "Recording", de: "Aufnahme" },
  routeFeedback: { en: "Your feedback", de: "Dein Feedback" },
  routeAnnouncement: { en: "{name} page", de: "Seite {name}" },
  resultCount: { en: "{n} techniques", de: "{n} Techniken" },
  resultCountOne: { en: "1 technique", de: "1 Technik" },
  analysisReady: { en: "Your feedback is ready.", de: "Dein Feedback ist fertig." },
  analysisFailed: {
    en: "The coach couldn't finish. Your recording is saved.",
    de: "Der Coach konnte nicht fertig werden. Deine Aufnahme ist gespeichert.",
  },
  appName: { en: "Fakundiae", de: "Fakundiae" },

  // Today screen
  dayLabel: { en: "Day {n}", de: "Tag {n}" },
  streakDays: { en: "{n}-day streak", de: "{n} Tage in Serie" },
  streakOneDay: { en: "1-day streak", de: "1 Tag in Serie" },
  streakNone: { en: "Start your streak today", de: "Starte heute deine Serie" },
  todayChallenge: { en: "Today's challenge", de: "Heutige Aufgabe" },
  wordOfDay: { en: "Word of the day", de: "Wort des Tages" },
  wordOfDayHint: { en: "Use it today.", de: "Bau es heute ein." },
  wordRevealHint: { en: "Tap to reveal", de: "Antippen" },
  beginSession: { en: "Take the stage", de: "Auf die Bühne" },
  doneToday: { en: "Day {n} complete", de: "Tag {n} geschafft" },
  doneTodaySub: { en: "The next challenge unlocks tomorrow.", de: "Morgen wartet die nächste Aufgabe." },
  reviewFeedback: { en: "View feedback", de: "Feedback ansehen" },
  practiceScenario: { en: "Practice a scenario", de: "Ein Szenario üben" },
  newChallenge: { en: "New challenge", de: "Neue Aufgabe" },
  difficulty: { en: "Difficulty", de: "Schwierigkeit" },
  targetLength: { en: "Aim for {a}–{b}", de: "Ziel: {a}–{b}" },
  rerollFailed: {
    en: "Couldn't draw a new challenge. Try again in a moment.",
    de: "Keine neue Aufgabe gezogen. Versuch es gleich noch einmal.",
  },
  dailyTipsTitle: { en: "Today's insights", de: "Impulse des Tages" },
  tipDoneXp: { en: "+10 XP per insight", de: "+10 XP pro Impuls" },
  tipCheckLabel: { en: "Mark as done: {title}", de: "Als erledigt markieren: {title}" },
  tipSaveFailed: { en: "Couldn't save that tick. Try again.", de: "Haken konnte nicht gespeichert werden. Versuch es erneut." },

  // Library (speaking & communication techniques)
  tipsTitle: { en: "Library", de: "Bibliothek" },
  tipsSub: { en: "{n} techniques", de: "{n} Techniken" },
  searchTips: { en: "Search techniques…", de: "Techniken durchsuchen…" },
  tipsContextFilter: { en: "Context", de: "Kontext" },
  tipsEffectFilter: { en: "Effect", de: "Wirkung" },
  tipsSourceLabel: { en: "Source", de: "Quelle" },
  tipsCaveatLabel: { en: "Caveat", de: "Einordnung" },

  // Scenarios
  libraryTitle: { en: "Scenarios", de: "Szenarien" },
  librarySub: { en: "{n} scenarios", de: "{n} Szenarien" },
  allCategories: { en: "All", de: "Alle" },
  surpriseMe: { en: "Surprise me", de: "Überrasch mich" },
  viewDeck: { en: "Cards", de: "Karten" },
  viewList: { en: "List", de: "Liste" },
  viewToggle: { en: "Layout", de: "Ansicht" },
  scenarios: { en: "{n} scenarios", de: "{n} Szenarien" },
  searchScenarios: { en: "Search scenarios…", de: "Szenarien durchsuchen…" },
  noResults: { en: "Nothing matches. Change the search or filter.", de: "Kein Treffer. Ändere Suche oder Filter." },
  recommendedNext: { en: "Recommended", de: "Empfohlen" },
  recommendedReason: { en: "Trains {dim}, your weakest score last time.", de: "Trainiert {dim}, zuletzt dein schwächster Wert." },
  difficultyBeginner: { en: "Beginner", de: "Einsteiger" },
  difficultyIntermediate: { en: "Intermediate", de: "Fortgeschritten" },
  difficultyAdvanced: { en: "Advanced", de: "Profi" },
  trainsLabel: { en: "Trains", de: "Trainiert" },
  timeApprox: { en: "~{n} min", de: "~{n} Min." },
  masteryPct: { en: "{n}% mastered", de: "{n}% gemeistert" },
  notPracticed: { en: "Not practiced yet", de: "Noch nicht geübt" },
  startExercise: { en: "Start exercise", de: "Übung starten" },
  emptyLibraryLead: {
    en: "New here? Start with",
    de: "Neu hier? Fang an mit",
  },

  // Session / recording
  ready: { en: "Ready when you are.", de: "Bereit, wenn du es bist." },
  startRecording: { en: "Start speaking", de: "Los sprechen" },
  stopRecording: { en: "Finish", de: "Fertig" },
  discard: { en: "Discard", de: "Verwerfen" },
  listening: { en: "Listening…", de: "Ich höre zu…" },
  analyzing: { en: "Your coach is listening back…", de: "Dein Coach hört zu…" },
  micDenied: {
    en: "Microphone access was blocked. Allow it in your browser's site settings, then try again.",
    de: "Der Mikrofon-Zugriff wurde blockiert. Erlaube ihn in den Website-Einstellungen deines Browsers und versuch es erneut.",
  },
  speechUnsupported: { en: "This browser can't transcribe live. Use Chrome, Edge or Safari, or type your speech below.", de: "Dieser Browser schreibt nicht live mit. Nutze Chrome, Edge oder Safari oder tippe deine Rede unten ein." },
  typeFallbackLabel: { en: "Type your speech", de: "Tippe deine Rede" },
  typeFallbackSubmit: { en: "Add to transcript", de: "Zum Transkript hinzufügen" },
  typeInstead: { en: "Type instead", de: "Stattdessen tippen" },
  tooShort: {
    en: "That was too short to coach. Give it at least ten words.",
    de: "Das war zu kurz für Feedback. Gib mir mindestens zehn Wörter.",
  },
  tooShortCount: { en: "Too short: {n} of 10 words.", de: "Noch zu kurz: {n} von 10 Wörtern." },
  finishingTake: { en: "Wrapping up…", de: "Wird abgeschlossen…" },
  recognitionLost: {
    en: "Speech recognition stopped — check your microphone or headset, then start again. Anything already transcribed is kept.",
    de: "Die Spracherkennung ist abgebrochen — prüfe Mikrofon oder Headset und starte neu. Bereits Erkanntes bleibt erhalten.",
  },
  takeInterrupted: {
    en: "Paused because you left the app or something took the microphone. Your words so far are kept.",
    de: "Pausiert, weil du die App verlassen hast oder etwas das Mikrofon übernommen hat. Deine bisherigen Worte sind gesichert.",
  },
  takeRestored: { en: "Your unfinished take is saved. Resume, or tap Finish for feedback.", de: "Deine Aufnahme ist gesichert. Setz sie fort oder tippe auf Fertig." },
  draftFound: { en: "Unfinished take saved ({n} words).", de: "Unfertige Aufnahme gesichert ({n} Wörter)." },
  draftFoundOne: { en: "Unfinished take saved (1 word).", de: "Unfertige Aufnahme gesichert (1 Wort)." },
  draftResume: { en: "Resume", de: "Fortsetzen" },
  draftAnalyse: { en: "Get feedback", de: "Auswerten" },
  draftTooShort: { en: "Under 10 words: too short for feedback.", de: "Unter 10 Wörtern: zu kurz für Feedback." },
  draftSaveFailed: {
    en: "Couldn't save it right now. It's still kept here; try again in a moment.",
    de: "Konnte gerade nicht gespeichert werden. Sie bleibt hier erhalten; versuch es gleich noch mal.",
  },
  notAnalysedYet: { en: "Tap to get feedback", de: "Tippen für Feedback" },
  coachStorageFull: {
    en: "Your phone is out of space, so the feedback couldn't be saved. Free up some space and tap “Get AI coaching” again.",
    de: "Dein Handy hat keinen Speicher mehr, daher konnte das Feedback nicht gespeichert werden. Schaff etwas Platz und tippe noch mal auf „KI-Coaching holen“.",
  },
  useWord: { en: "Bonus: use “{w}”", de: "Bonus: Verwende „{w}“" },
  idealRange: { en: "Ideal: {a}–{b}", de: "Ideal: {a}–{b}" },
  maxTime: { en: "Max: {t}", de: "Max.: {t}" },
  overMaxHint: { en: "Over time. Wrap up.", de: "Zeit um. Komm zum Schluss." },
  waitingForSpeech: { en: "Listening…", de: "Ich höre zu…" },
  pauseRecording: { en: "Pause", de: "Pause" },
  resumeRecording: { en: "Resume", de: "Fortsetzen" },
  pausedLabel: { en: "Recording paused", de: "Aufnahme pausiert" },
  discardConfirmTitle: { en: "Discard this recording?", de: "Diese Aufnahme verwerfen?" },
  discardConfirmBody: { en: "What you've said will be lost for good.", de: "Das Gesagte geht endgültig verloren." },
  discardConfirmYes: { en: "Yes, discard", de: "Ja, verwerfen" },
  discardConfirmCancel: { en: "Keep recording", de: "Weiter aufnehmen" },
  deckPrev: { en: "Previous", de: "Zurück" },
  deckNext: { en: "Next", de: "Weiter" },

  // Feedback
  overall: { en: "Overall", de: "Gesamt" },
  scorePace: { en: "Pace", de: "Tempo" },
  scoreFillers: { en: "Filler words", de: "Füllwörter" },
  scoreFluency: { en: "Fluency", de: "Redefluss" },
  scoreEloquence: { en: "Words & Eloquence", de: "Worte & Eloquenz" },
  scoreStructure: { en: "Structure", de: "Struktur" },
  scoreStyle: { en: "Stylistic devices", de: "Stilmittel" },
  scoreComprehensiveness: { en: "Comprehensiveness", de: "Vollständigkeit" },
  scoreLogic: { en: "Logic of arguments", de: "Argumentationslogik" },
  scorePhrasing: { en: "Phrasing", de: "Ausdruck" },
  scoreProfessionalism: { en: "Professionalism", de: "Professionalität" },
  categoryScores: { en: "The seven dimensions", de: "Die sieben Dimensionen" },
  deliveryDetail: { en: "Delivery detail", de: "Vortrag im Detail" },
  coachSummary: { en: "Coach's verdict", de: "Urteil des Coaches" },
  whatWorked: { en: "What you did well", de: "Was du gut gemacht hast" },
  sayItBetter: { en: "Say it better", de: "Sag es besser" },
  yourVersion: { en: "You said", de: "Du sagtest" },
  betterVersion: { en: "Stronger", de: "Stärker" },
  nextSteps: { en: "Work on this next", de: "Daran arbeitest du als Nächstes" },
  transcriptTitle: { en: "Transcript", de: "Transkript" },
  wpmUnit: { en: "wpm", de: "WpM" },
  wordsUnit: { en: "words", de: "Wörter" },
  pausesUnit: { en: "pauses", de: "Pausen" },
  fillersDetected: { en: "fillers", de: "Füllwörter" },
  offlineCoach: {
    en: "Offline analysis — connect to the internet for full AI coaching.",
    de: "Offline-Analyse — geh online für das volle KI-Coaching.",
  },
  retryCoach: { en: "Get AI coaching", de: "KI-Coaching holen" },
  coachFailed: {
    en: "Couldn't reach your coach. Your recording and metrics are saved — retry when you're back online.",
    de: "Dein Coach war nicht erreichbar. Aufnahme und Messwerte sind gespeichert — versuch es online erneut.",
  },
  wordUsedYes: { en: "Word of the day: used", de: "Wort des Tages: verwendet" },
  wordUsedNo: { en: "Word of the day: not used", de: "Wort des Tages: nicht verwendet" },
  backToToday: { en: "Back to today", de: "Zurück zu Heute" },
  anotherScenario: { en: "Another scenario", de: "Noch ein Szenario" },

  // The scored metrics (progression system)
  metricClarity: { en: "Clarity", de: "Klarheit" },
  metricConfidence: { en: "Confidence", de: "Souveränität" },
  metricStructure: { en: "Structure", de: "Struktur" },
  metricPace: { en: "Pace", de: "Tempo" },
  metricFluency: { en: "Fluency", de: "Redefluss" },
  metricWordPower: { en: "Word power", de: "Wortkraft" },
  metricConciseness: { en: "Conciseness", de: "Prägnanz" },
  metricEngagement: { en: "Engagement", de: "Wirkung" },
  metricVocalVariety: { en: "Vocal variety", de: "Stimmvariation" },
  metricMessage: { en: "Message", de: "Kernaussage" },
  metricAudienceFocus: { en: "Audience focus", de: "Publikumsbezug" },

  // Short metric names — radar axis labels, must stay genuinely short
  metricShortClarity: { en: "Clarity", de: "Klarheit" },
  metricShortConfidence: { en: "Confidence", de: "Souverän" },
  metricShortStructure: { en: "Structure", de: "Struktur" },
  metricShortPace: { en: "Pace", de: "Tempo" },
  metricShortFluency: { en: "Fluency", de: "Fluss" },
  metricShortWordPower: { en: "Power", de: "Kraft" },
  metricShortConciseness: { en: "Concise", de: "Prägnanz" },
  metricShortEngagement: { en: "Engage", de: "Wirkung" },
  metricShortVocalVariety: { en: "Voice", de: "Stimme" },
  metricShortMessage: { en: "Message", de: "Botschaft" },
  metricShortAudienceFocus: { en: "Audience", de: "Publikum" },

  // Speaking profile radar (Progress)
  radarTitle: { en: "Speaking profile", de: "Sprechprofil" },
  radarTitleFeedback: { en: "This session's profile", de: "Profil dieser Übung" },
  radarLegendCurrent: { en: "This session", de: "Diese Übung" },
  radarLegendPrev: { en: "Previous", de: "Davor" },
  radarLegendAverage: { en: "Your average", de: "Dein Durchschnitt" },
  radarLegendLast: { en: "Last session", de: "Letzte Übung" },
  radarEmpty: {
    en: "Record your first session to see your speaking profile",
    de: "Nimm deine erste Übung auf, um dein Sprechprofil zu sehen",
  },
  metricNoNote: {
    en: "No feedback recorded for this metric.",
    de: "Für diese Metrik ist kein Feedback gespeichert.",
  },
  metricDeltaVs: { en: "vs last session", de: "ggü. letzter Übung" },
  metricDeltaVsAvg: { en: "vs your average", de: "ggü. deinem Durchschnitt" },
  trendAvgLabel: { en: "avg", de: "Ø" },

  // AI feedback loading + failure states
  coachReviewing: { en: "Reviewing your recording", de: "Ich höre deine Aufnahme durch" },
  aiLoading1: { en: "Listening back…", de: "Ich höre alles noch einmal…" },
  aiLoading2: { en: "Measuring your pace…", de: "Ich messe dein Tempo…" },
  aiLoading3: { en: "Weighing your words…", de: "Ich wäge deine Worte…" },
  aiLoading4: { en: "Scoring the eight metrics…", de: "Ich bewerte die acht Metriken…" },
  coachTimeout: {
    en: "That took too long. Try again?",
    de: "Das hat zu lange gedauert. Noch einmal versuchen?",
  },
  coachOfflineTitle: { en: "Couldn't reach your coach", de: "Coach nicht erreichbar" },
  coachWhyNetwork: {
    en: "Why: your device couldn't reach the server — check your connection and try again.",
    de: "Grund: Dein Gerät hat den Server nicht erreicht — prüfe deine Verbindung und versuch es erneut.",
  },
  coachWhyTimeout: {
    en: "Why: the coach took too long to answer. Try again.",
    de: "Grund: Der Coach hat zu lange gebraucht. Versuch es erneut.",
  },
  coachWhyNoKey: {
    en: "Why: the server has no coach key configured. Retrying won't help until the key is set.",
    de: "Grund: Auf dem Server ist kein Coach-Schlüssel hinterlegt. Erneut versuchen hilft erst, wenn er gesetzt ist.",
  },
  coachWhyUpstream: {
    en: "Why: the AI service answered with an error (key, credit or outage). Try again in a moment.",
    de: "Grund: Der KI-Dienst hat mit einem Fehler geantwortet (Schlüssel, Guthaben oder Ausfall). Versuch es gleich noch einmal.",
  },
  coachWhyReply: {
    en: "Why: the coach's reply was incomplete or unreadable. A retry usually fixes it.",
    de: "Grund: Die Antwort des Coaches war unvollständig oder unlesbar. Ein neuer Versuch hilft meist.",
  },
  coachWhyBlocked: {
    en: "Why: the server refused the request (403/405). Reload the app to get the latest version.",
    de: "Grund: Der Server hat die Anfrage abgelehnt (403/405). Lade die App neu, um die neueste Version zu bekommen.",
  },
  coachWhyRejected: {
    en: "Why: the server rejected this recording's data as invalid or too large.",
    de: "Grund: Der Server hat die Daten dieser Aufnahme als ungültig oder zu groß abgelehnt.",
  },
  coachWhyMissing: {
    en: "Why: the coach service wasn't found at this address. Reload the app and try again.",
    de: "Grund: Der Coach-Dienst wurde unter dieser Adresse nicht gefunden. Lade die App neu und versuch es erneut.",
  },
  coachWhyServer: {
    en: "Why: the server had an internal error. Try again in a moment.",
    de: "Grund: Auf dem Server ist ein interner Fehler aufgetreten. Versuch es gleich noch einmal.",
  },
  coachCodeLabel: { en: "Error code", de: "Fehlercode" },
  coachTimeoutBody: {
    en: "The analysis didn't finish in time. Your recording and metrics are saved — a retry usually goes through.",
    de: "Die Analyse wurde nicht rechtzeitig fertig. Aufnahme und Messwerte sind gespeichert — ein erneuter Versuch klappt meist.",
  },
  scenarioMissing: {
    en: "This scenario isn't available. Pick another one from the library.",
    de: "Dieses Szenario gibt es nicht. Such dir ein anderes aus der Bibliothek aus.",
  },
  sessionMissing: {
    en: "Session not found — it may have been removed from this device.",
    de: "Übung nicht gefunden — sie wurde vielleicht von diesem Gerät entfernt.",
  },

  // Recording screen
  recordingLabel: { en: "Recording", de: "Aufnahme" },
  zoneWarmup: { en: "Warming up", de: "Warmlaufen" },
  zoneBuilding: { en: "Building", de: "Im Aufbau" },
  zoneIdeal: { en: "Ideal window", de: "Ideales Fenster" },
  zoneWrapUp: { en: "Wrap up", de: "Zum Schluss kommen" },
  zoneOver: { en: "Over time", de: "Überzogen" },
  expClarity: {
    en: "How easily a listener follows your ideas.",
    de: "Wie mühelos ein Zuhörer deinen Gedanken folgt.",
  },
  expConfidence: {
    en: "How assured you sound — hedge words and “just” or “sorry” lower it.",
    de: "Wie souverän du klingst — Relativierungen sowie „nur“ oder „tut mir leid“ senken den Wert.",
  },
  expStructure: {
    en: "A hook to open, clear transitions, a closing line.",
    de: "Ein Aufhänger zum Einstieg, klare Übergänge, ein Schlusssatz.",
  },
  expPace: {
    en: "Words per minute in the easy-to-follow band, and how well your pauses sit.",
    de: "Wörter pro Minute im gut folgbaren Bereich und wie gut deine Pausen sitzen.",
  },
  expFluency: {
    en: "Fillers, false starts, and repeated words.",
    de: "Füllwörter, Fehlstarts und Wiederholungen.",
  },
  expWordPower: {
    en: "Strong, vivid words over weak, vague ones.",
    de: "Starke, bildhafte Wörter statt schwacher, vager.",
  },
  expConciseness: {
    en: "Every sentence earns its place.",
    de: "Jeder Satz verdient seinen Platz.",
  },
  expEngagement: {
    en: "Examples, stories, numbers and rhetorical devices.",
    de: "Beispiele, Geschichten, Zahlen und Stilmittel.",
  },
  expVocalVariety: {
    en: "Pitch and volume that move, measured from your voice. A flat voice scores low.",
    de: "Tonhöhe und Lautstärke, die sich bewegen, gemessen an deiner Stimme. Eine flache Stimme gibt wenig Punkte.",
  },
  expMessage: {
    en: "One clear takeaway a listener could repeat.",
    de: "Eine klare Kernaussage, die ein Zuhörer wiedergeben könnte.",
  },
  expAudienceFocus: {
    en: "Speaking to the listener: “you”, questions, why it matters to them.",
    de: "Die Zuhörer ansprechen: direkte Anrede, Fragen, warum es sie betrifft.",
  },

  // Feedback (redesigned report)
  moreDetail: { en: "More detail", de: "Mehr Details" },
  wordBonusChip: { en: "+20 word of the day", de: "+20 Wort des Tages" },
  xpPendingChip: { en: "XP pending", de: "XP ausstehend" },
  xpPendingNote: {
    en: "XP is awarded once the full analysis completes.",
    de: "XP gibt es, sobald die volle Analyse abgeschlossen ist.",
  },
  reconnectNote: {
    en: "Reconnect for your full score.",
    de: "Geh online für deine volle Bewertung.",
  },
  levelUpTitle: { en: "Level up", de: "Aufgestiegen" },
  viewStats: { en: "View stats", de: "Zur Statistik" },
  improveTitle: { en: "Two things to work on", de: "Zwei Dinge zum Üben" },
  sinceLastTime: { en: "Since last time", de: "Seit dem letzten Mal" },
  drillTitle: { en: "60-second drill", de: "60-Sekunden-Übung" },
  gradeTrendUp: { en: "{n} above your last {k} sessions", de: "{n} über deinen letzten {k} Übungen" },
  gradeTrendDown: { en: "{n} below your last {k} sessions", de: "{n} unter deinen letzten {k} Übungen" },
  gradeTrendFlat: { en: "In line with your last {k} sessions", de: "Auf dem Niveau deiner letzten {k} Übungen" },
  gradeVariesNote: {
    en: "The AI-judged parts can vary slightly between analyses.",
    de: "Die KI-bewerteten Teile können zwischen Analysen leicht schwanken.",
  },
  dailyBonusChip: { en: "+{n} daily practice", de: "+{n} Tagesübung" },
  improvementBonusChip: { en: "+{n} improvement", de: "+{n} Fortschritt" },
  stylisticTitle: { en: "Stylistic devices", de: "Stilmittel" },
  vocalDeliveryTitle: { en: "Vocal delivery", de: "Stimmlicher Vortrag" },
  articulationLabel: { en: "Articulation", de: "Artikulation" },
  melodyTitle: { en: "Melody and pauses", de: "Melodie und Pausen" },
  melodyPitchLabel: { en: "Pitch", de: "Tonhöhe" },
  melodyPitchValue: { en: "{n} semitones", de: "{n} Halbtöne" },
  pitchFlat: {
    en: "Almost a monotone. Raise your voice on key words and let it fall at the end of a sentence.",
    de: "Fast monoton. Heb die Stimme bei Schlüsselwörtern und lass sie am Satzende sinken.",
  },
  pitchCalm: {
    en: "A little flat. Your voice moves, but a bit more swing on key words would hold attention.",
    de: "Etwas gleichmäßig. Deine Stimme bewegt sich, bei Schlüsselwörtern darf es mehr sein.",
  },
  pitchLively: {
    en: "Lively. Your voice rises and falls enough to keep listeners with you.",
    de: "Lebendig. Deine Stimme hebt und senkt sich genug, um Zuhörer mitzunehmen.",
  },
  pitchWild: {
    en: "Very animated. Keep it, but make sure the biggest swings land on what matters most.",
    de: "Sehr lebhaft. Setz die größten Ausschläge auf das, was am wichtigsten ist.",
  },
  melodyPausesLabel: { en: "Pauses", de: "Pausen" },
  melodyPausesValue: { en: "{n} · typically {s} s", de: "{n} · meist {s} s" },
  pausesNone: {
    en: "No clear pauses. Stop for a moment before your key point so it can sink in.",
    de: "Keine klaren Pausen. Halte vor deiner Kernaussage kurz inne, damit sie wirkt.",
  },
  pausesShort: {
    en: "Your pauses are very short. Give a key point a full breath of silence.",
    de: "Deine Pausen sind sehr kurz. Gönn einer Kernaussage einen vollen Atemzug Stille.",
  },
  pausesLong: {
    en: "Your pauses run long. Listeners may read them as searching for words.",
    de: "Deine Pausen sind lang. Zuhörer können das als Wortsuche verstehen.",
  },
  pausesSomeLong: {
    en: "Good length overall, but {k} stretched past 2 s and may sound like hesitation.",
    de: "Insgesamt gut, aber {k} dauerten über 2 s und klingen schnell nach Zögern.",
  },
  pausesGood: {
    en: "Well sized. Pauses this long add weight instead of breaking the flow.",
    de: "Gut dosiert. Pausen in dieser Länge geben Gewicht, ohne den Fluss zu stören.",
  },
  melodyVolumeLabel: { en: "Loudness", de: "Lautstärke" },
  melodyVolumeValue: { en: "{n} dB swing", de: "{n} dB Spanne" },
  volumeFlat: {
    en: "Very even. Speak a little louder on the point you want remembered.",
    de: "Sehr gleichmäßig. Sprich die Kernaussage etwas lauter.",
  },
  volumeGood: {
    en: "Your volume shifts enough to put weight on the important parts.",
    de: "Deine Lautstärke wechselt genug, um Wichtiges zu betonen.",
  },
  volumeWide: {
    en: "Big jumps in volume. Keep the quiet parts audible.",
    de: "Große Sprünge in der Lautstärke. Halte auch leise Stellen hörbar.",
  },
  melodyRateLabel: { en: "Pause rhythm", de: "Pausenrhythmus" },
  melodyRateValue: { en: "{n} per minute", de: "{n} pro Minute" },
  rateFew: {
    en: "Few pauses. Breathe between thoughts so listeners can keep up.",
    de: "Wenige Pausen. Atme zwischen Gedanken, damit Zuhörer mitkommen.",
  },
  rateGood: {
    en: "A natural rhythm of speaking and stopping.",
    de: "Ein natürlicher Wechsel aus Sprechen und Innehalten.",
  },
  rateMany: {
    en: "Many stops. Finish the sentence before you pause.",
    de: "Viele Stopps. Sprich den Satz zu Ende, bevor du pausierst.",
  },
  melodyPlacementLabel: { en: "Pauses at sentence ends", de: "Pausen am Satzende" },
  melodyPlacementValue: { en: "{n}%", de: "{n} %" },
  placementOff: {
    en: "Most pauses fall mid-sentence. Save them for the end of a thought.",
    de: "Die meisten Pausen liegen mitten im Satz. Spar sie für das Ende eines Gedankens auf.",
  },
  placementMixed: {
    en: "Some pauses land mid-sentence. Move them to where a thought ends.",
    de: "Manche Pausen liegen mitten im Satz. Setz sie ans Ende eines Gedankens.",
  },
  placementGood: {
    en: "Your pauses sit where thoughts end, so each one lands.",
    de: "Deine Pausen sitzen am Ende von Gedanken, so wirkt jede.",
  },
  melodyUnmeasured: {
    en: "Voice score not measured: too little clear voice in this take. Speak at least 15 seconds close to the microphone.",
    de: "Stimme nicht gemessen: zu wenig klare Stimme in dieser Aufnahme. Sprich mindestens 15 Sekunden nah am Mikrofon.",
  },
  melodyRunLabel: { en: "Longest flow", de: "Längster Redefluss" },
  melodyRunValue: { en: "{n} s", de: "{n} s" },
  runChoppy: {
    en: "Your speech breaks up often. Finish a thought before you stop.",
    de: "Deine Rede bricht oft ab. Sprich einen Gedanken zu Ende, bevor du stoppst.",
  },
  runSteady: {
    en: "A good stretch without stalling. Your thoughts come out in one piece.",
    de: "Ein guter Abschnitt ohne Stocken. Deine Gedanken kommen am Stück.",
  },
  runLong: {
    en: "A very long run without a breath. Add a pause so listeners can keep up.",
    de: "Sehr lang ohne Atempause. Setz eine Pause, damit Zuhörer mitkommen.",
  },
  easyBandLabel: { en: "easy to follow", de: "gut folgbar" },
  confidenceTitle: { en: "Confidence", de: "Souveränität" },
  paceSectionTitle: { en: "Pace", de: "Tempo" },
  meterTentative: { en: "Tentative", de: "Zögerlich" },
  meterCommanding: { en: "Commanding", de: "Souverän" },
  meterSlow: { en: "Slow", de: "Langsam" },
  meterFast: { en: "Fast", de: "Schnell" },
  confLabelTentative: { en: "Tentative", de: "Zögerlich" },
  confLabelHesitant: { en: "Hesitant", de: "Unsicher" },
  confLabelSteady: { en: "Steady", de: "Stabil" },
  confLabelAssured: { en: "Assured", de: "Sicher" },
  confLabelCommanding: { en: "Commanding", de: "Souverän" },

  // Progress / progression
  statsLabel: { en: "Stats", de: "Statistik" },
  xpTotal: { en: "{n} XP total", de: "{n} XP gesamt" },
  levelLabel: { en: "Level {n}", de: "Stufe {n}" },
  dateToday: { en: "Today", de: "Heute" },
  radarTapHint: { en: "Tap a skill for the coach's note", de: "Tippe auf eine Fähigkeit für die Coach-Notiz" },
  dateYesterday: { en: "Yesterday", de: "Gestern" },
  xpToNext: { en: "{n} XP to {rank}", de: "{n} XP bis {rank}" },
  maxRank: { en: "Max rank", de: "Höchster Rang" },
  levelWord: { en: "Level {n}", de: "Level {n}" },

  // Progress
  progressTitle: { en: "Your journey", de: "Deine Reise" },
  sessionsCount: { en: "Sessions", de: "Übungen" },
  avgScore: { en: "Avg. score", de: "Ø-Punkte" },
  avgScoreRecent: { en: "Recent average", de: "Ø zuletzt" },
  bestScore: { en: "Best", de: "Bestwert" },
  trendTitle: { en: "Score trend", de: "Punkteverlauf" },
  historyTitle: { en: "History", de: "Verlauf" },
  focusTitle: { en: "Focus point", de: "Fokus-Punkt" },
  focusClarity: {
    en: "Before you speak, name your point in one sentence — then say that sentence first.",
    de: "Bevor du sprichst: Fasse deinen Punkt in einem Satz — und sag diesen Satz zuerst.",
  },
  focusConfidence: {
    en: "Cut the hedges: drop “I think” and “maybe” and end sentences firmly, not upward.",
    de: "Streich die Relativierungen: Kein „ich glaube“, kein „vielleicht“ — und beende Sätze fest.",
  },
  focusStructure: {
    en: "Use a visible arc: one-line opening, three points, one-line close — signpost each turn.",
    de: "Nutze einen klaren Bogen: Ein-Satz-Einstieg, drei Punkte, Ein-Satz-Schluss — kündige jeden Übergang an.",
  },
  focusPace: {
    en: "Practice with a timer: aim for the easy-to-follow band and pause at every full stop.",
    de: "Übe mit Timer: Ziel ist das gut folgbare Tempo — und eine Pause an jedem Satzende.",
  },
  focusFluency: {
    en: "Replace every filler with one silent beat; when you trip, restart the whole sentence.",
    de: "Ersetze jedes Füllwort durch eine stille Sekunde; nach einem Stolperer den ganzen Satz neu.",
  },
  focusWordPower: {
    en: "Swap one vague word per sentence for a concrete, vivid one before you record again.",
    de: "Tausche pro Satz ein vages Wort gegen ein konkretes, bildhaftes — dann nimm neu auf.",
  },
  focusConciseness: {
    en: "Say each point once, then stop — if a sentence restates the last one, cut it.",
    de: "Sag jeden Punkt einmal, dann stopp — wiederholt ein Satz den letzten, streich ihn.",
  },
  focusEngagement: {
    en: "Plant one deliberate device per speech: a rule of three, a contrast, or a question.",
    de: "Setz pro Rede ein bewusstes Stilmittel: eine Dreierfigur, einen Kontrast oder eine Frage.",
  },
  emptyProgress: { en: "No sessions yet.", de: "Noch keine Übungen." },
  emptyProgressCta: { en: "Record your first session", de: "Nimm deine erste Übung auf" },

  // Settings
  settingsTitle: { en: "Settings", de: "Einstellungen" },
  accountTitle: { en: "Account", de: "Konto" },
  accountEmail: { en: "Email", de: "E-Mail" },
  accountPassword: { en: "Password", de: "Passwort" },
  accountSignedInAs: { en: "Signed in as {email}", de: "Angemeldet als {email}" },
  accountSyncing: { en: "Saving your progress…", de: "Fortschritt wird gesichert…" },
  accountSynced: { en: "Progress saved to your account.", de: "Fortschritt in deinem Konto gesichert." },
  accountSyncError: { en: "Couldn't reach the server. Recent changes are saved once you're back online.", de: "Server nicht erreichbar. Neue Änderungen werden gesichert, sobald du online bist." },
  accountSignOut: { en: "Sign out", de: "Abmelden" },
  accountSignOutTitle: { en: "Sign out?", de: "Abmelden?" },
  accountSignOutBody: {
    en: "Your progress stays in your account and comes back when you sign in again. It will be removed from this device.",
    de: "Dein Fortschritt bleibt in deinem Konto und ist wieder da, wenn du dich erneut anmeldest. Von diesem Gerät wird er entfernt.",
  },
  accountSignOutWorking: { en: "Signing out…", de: "Abmeldung läuft…" },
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
  routeReset: { en: "New password", de: "Neues Passwort" },
  routeConfirm: { en: "Email confirmation", de: "E-Mail-Bestätigung" },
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
  settingsPrivacyTitle: { en: "Privacy", de: "Datenschutz" },
  settingsPrivacyBody: { en: "Sessions, scores and transcripts are stored on this device and in your account. For feedback, the transcript text is sent to Anthropic (the maker of Claude) and is not kept by Fakundiae. Your browser's speech recognition may send audio to its own provider (Chrome uses Google).", de: "Übungen, Bewertungen und Transkripte liegen auf diesem Gerät und in deinem Konto. Für das Feedback geht der Transkript-Text an Anthropic (Hersteller von Claude); Fakundiae speichert ihn nicht. Die Spracherkennung deines Browsers sendet Audio eventuell an ihren Anbieter (Chrome nutzt Google)." },
  settingsLanguage: { en: "Language", de: "Sprache" },
  settingsDataTitle: { en: "Data", de: "Daten" },
  resetDataTitle: { en: "Reset app data", de: "App-Daten zurücksetzen" },
  resetDataDesc: { en: "Wipe all progress from this device and start again at day one.", de: "Löscht allen Fortschritt auf diesem Gerät. Du startest bei Tag eins." },
  resetDataDescAccount: { en: "Delete your account and all progress, here and on the server, and start again at day one.", de: "Löscht dein Konto und allen Fortschritt, hier und auf dem Server. Du startest bei Tag eins." },
  resetDataButton: { en: "Reset data", de: "Daten zurücksetzen" },
  resetConfirmTitle: { en: "Reset everything?", de: "Wirklich alles zurücksetzen?" },
  resetConfirmBody: {
    en: "This is permanent and cannot be undone. It will erase:",
    de: "Das ist endgültig und kann nicht rückgängig gemacht werden. Gelöscht werden:",
  },
  resetItemXp: { en: "Your XP and level", de: "Deine XP und dein Level" },
  resetItemStreak: { en: "Your streaks", de: "Deine Serien" },
  resetItemHistory: { en: "Your practice history and scores", de: "Dein Übungsverlauf und deine Bewertungen" },
  resetItemRecordings: {
    en: "Saved recordings and transcripts",
    de: "Gespeicherte Aufnahmen und Transkripte",
  },
  resetItemAccount: {
    en: "Your account and everything saved in it",
    de: "Dein Konto und alles, was darin gesichert ist",
  },
  resetItemSettings: {
    en: "All settings and preferences (back to defaults)",
    de: "Alle Einstellungen und Präferenzen (zurück auf Standard)",
  },
  resetConfirmYes: { en: "Yes, reset everything", de: "Ja, alles zurücksetzen" },
  resetConfirmCancel: { en: "Cancel", de: "Abbrechen" },
  resetWorking: { en: "Resetting…", de: "Wird zurückgesetzt…" },
  resetFailed: {
    en: "The reset didn't complete — your data is still here. Close any other tabs with Fakundiae open, then try again.",
    de: "Das Zurücksetzen ist nicht durchgelaufen — deine Daten sind noch da. Schließe andere Tabs mit Fakundiae und versuch es erneut.",
  },
  storageTitle: { en: "Storage", de: "Speicher" },
  installNudgeTitle: { en: "Install the app to keep your history", de: "Installier die App, um deinen Verlauf zu sichern" },
  installNudgeBody: {
    en: "Your practice history lives only on this device. In a browser tab, the browser may delete it, for example after a week without a visit.",
    de: "Dein Übungsverlauf ist nur auf diesem Gerät gespeichert. In einem Browser-Tab kann der Browser ihn löschen, etwa nach einer Woche ohne Besuch.",
  },
  installNudgeHowIos: {
    en: "In Safari, tap Share, then “Add to Home Screen”, and open the app from there.",
    de: "Tippe in Safari auf Teilen, dann auf „Zum Home-Bildschirm“, und öffne die App von dort.",
  },
  installNudgeHowOther: {
    en: "Use “Install app” in your browser's menu, and open the app from there.",
    de: "Nutze „App installieren“ im Menü deines Browsers und öffne die App von dort.",
  },
  installNudgeLater: { en: "Remind me later", de: "Später erinnern" },
  installNudgeHow: { en: "How?", de: "Wie?" },
  storagePersisted: { en: "Your history is stored permanently.", de: "Dein Verlauf ist dauerhaft gespeichert." },
  storageSynced: { en: "Your history is backed up to your account.", de: "Dein Verlauf ist in deinem Konto gesichert." },
  storageBestEffort: { en: "Your history isn't stored permanently: the browser may delete it when space runs low. Complete a session to fix this.", de: "Dein Verlauf ist nicht dauerhaft gesichert: Bei Speichermangel kann der Browser ihn löschen. Schließe eine Übung ab, um das zu ändern." },

  // Storage / load failures
  dataUnavailableTitle: {
    en: "Couldn't load your data",
    de: "Deine Daten konnten nicht geladen werden",
  },
  dataUnavailableBody: {
    en: "Your practice history is stored on this device and hasn't been deleted — the app just couldn't reach it. Close any other open tabs and try again.",
    de: "Dein Übungsverlauf liegt auf diesem Gerät und wurde nicht gelöscht — die App konnte nur nicht darauf zugreifen. Schließe andere offene Tabs und versuch es erneut.",
  },
  retry: { en: "Try again", de: "Erneut versuchen" },
  radarUnscored: { en: "not scored", de: "nicht bewertet" },
  scoreRingLabel: { en: "{n} out of 100, grade {g}", de: "{n} von 100, Note {g}" },
  trendChartLabel: {
    en: "Score trend across {n} sessions, from {lo} to {hi}, averaging {avg}.",
    de: "Punkteverlauf über {n} Übungen, von {lo} bis {hi}, im Schnitt {avg}.",
  },
  coachBusyTitle: { en: "Too many requests", de: "Zu viele Anfragen" },
  coachBusyBody: {
    en: "The coach is rate-limited right now. Your recording and score are saved — wait a few minutes, then fetch the full feedback.",
    de: "Der Coach ist gerade ausgebremst. Deine Aufnahme und deine Bewertung sind gespeichert — warte ein paar Minuten und hol dann das vollständige Feedback.",
  },
  saveFailedTitle: { en: "Couldn't save this recording", de: "Aufnahme konnte nicht gespeichert werden" },
  saveFailedBody: {
    en: "Your words are still here. This device may be out of storage space — free some up, then try again.",
    de: "Deine Aufnahme ist noch da. Möglicherweise ist der Speicher voll — gib etwas frei und versuch es erneut.",
  },

  // Misc
  minutes: { en: "min", de: "Min." },
  seconds: { en: "s", de: "s" },
  loading: { en: "Setting the stage…", de: "Die Bühne wird bereitet…" },
} as const;

export type StringKey = keyof typeof strings;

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
