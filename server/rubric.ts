/**
 * The coach's rubric: for every metric Claude judges, a fixed list of yes/no
 * checks. Claude answers each check with a verbatim quote first and a verdict
 * second; THIS file turns the share of passed checks into the 0–100 score, so
 * the number is a fixed function of the answers and not a second opinion
 * typed in by the model.
 *
 * Pure and dependency-free on purpose: server/coach.ts builds both the JSON
 * schema and the system prompt from RUBRIC, so the ids, the questions and the
 * scoring can never drift apart.
 */

/**
 * Score for a metric where every check failed / where every check passed. Not
 * 0 and 100: a speech that fails all three checks still said something, and a
 * speech that passes them all is "compelling" (the coach's top-but-one band),
 * not automatically "exceptional". The share in between maps linearly.
 */
export const RUBRIC_SCORE_NONE_PASSED = 30;
export const RUBRIC_SCORE_ALL_PASSED = 95;

/** Longest evidence snippet kept, in words; the prompt asks for fewer. */
export const EVIDENCE_MAX_WORDS = 15;

export const RUBRIC_METRICS = [
  "clarity",
  "confidence",
  "structure",
  "fluency",
  "message",
  "conciseness",
  "wordPower",
  "engagement",
  "audienceFocus",
] as const;

export type RubricMetric = (typeof RUBRIC_METRICS)[number];

export interface RubricCheckDef {
  /** Key in the reply; stable, never shown to the user. */
  id: string;
  en: string;
  de: string;
}

export const RUBRIC: Record<RubricMetric, readonly RubricCheckDef[]> = {
  clarity: [
    {
      id: "precise",
      en: "Key claims are worded precisely enough that a listener knows exactly what is meant?",
      de: "Kernaussagen sind so präzise formuliert, dass ein Zuhörer genau weiß, was gemeint ist?",
    },
    {
      id: "referents",
      en: "Every “this”, “it”, “they” points back to something obvious?",
      de: "Jedes „das“, „es“, „sie“ verweist auf etwas Eindeutiges?",
    },
    {
      id: "untangled",
      en: "No sentence is so tangled that a listener would need to hear it twice?",
      de: "Kein Satz ist so verschachtelt, dass man ihn zweimal hören müsste?",
    },
    {
      id: "terms",
      en: "Any technical or unusual term is explained or avoided?",
      de: "Fachbegriffe oder ungewöhnliche Wörter werden erklärt oder vermieden?",
    },
  ],
  confidence: [
    {
      id: "committed",
      en: "Claims are stated as commitments, not as guesses or questions?",
      de: "Aussagen werden als Festlegungen formuliert, nicht als Vermutungen oder Fragen?",
    },
    {
      id: "firm_endings",
      en: "Sentences end firmly instead of trailing off?",
      de: "Sätze enden fest, statt zu verklingen?",
    },
    {
      id: "owns_point",
      en: "The speaker never disowns their own point (“but that is just my opinion”, “I am probably wrong”)? Judge whole statements only: single hedge words and softeners are charged separately by the app.",
      de: "Die Person nimmt ihre eigene Aussage nie zurück („aber das ist nur meine Meinung“, „ich liege wohl falsch“)? Beurteile nur ganze Aussagen: einzelne Relativierungen und Weichmacher zieht die App separat ab.",
    },
  ],
  structure: [
    {
      id: "hook",
      en: "Opens with a hook (a question, story, bold claim or striking fact) rather than throat-clearing?",
      de: "Beginnt mit einem Aufhänger (Frage, Geschichte, mutige These oder auffällige Tatsache) statt mit Anlaufen?",
    },
    {
      id: "order",
      en: "Ideas come in an order where each one builds on the one before?",
      de: "Die Gedanken folgen einer Ordnung, in der jeder auf dem vorigen aufbaut?",
    },
    {
      id: "signposts",
      en: "Transitions or signposts tell the listener when the speech moves to a new part?",
      de: "Übergänge oder Wegweiser zeigen dem Zuhörer, wann ein neuer Teil beginnt?",
    },
    {
      id: "close",
      en: "Ends with a closing line or call to action rather than simply stopping?",
      de: "Endet mit einem Schlusssatz oder Handlungsaufruf, statt einfach aufzuhören?",
    },
  ],
  fluency: [
    {
      id: "no_abandoned",
      en: "No sentence is abandoned halfway?",
      de: "Kein Satz wird auf halbem Weg abgebrochen?",
    },
    {
      id: "no_restarts",
      en: "No restart or self-correction a listener would notice?",
      de: "Kein Neuanfang und keine Selbstkorrektur, die ein Zuhörer bemerken würde?",
    },
    {
      id: "handover",
      en: "Each idea hands over to the next without a stumble?",
      de: "Jeder Gedanke geht ohne Stolpern in den nächsten über?",
    },
  ],
  message: [
    {
      id: "answers",
      en: "Answers or addresses the speaking prompt?",
      de: "Beantwortet oder behandelt die Sprechaufgabe?",
    },
    {
      id: "one_point",
      en: "States one main point in a single sentence?",
      de: "Formuliert einen Hauptgedanken in einem einzigen Satz?",
    },
    {
      id: "supports",
      en: "Every section supports that point?",
      de: "Jeder Abschnitt stützt diesen Gedanken?",
    },
    {
      id: "repeats",
      en: "Ends by repeating or applying the point?",
      de: "Endet damit, den Gedanken zu wiederholen oder anzuwenden?",
    },
  ],
  conciseness: [
    {
      id: "no_cuts",
      en: "No sentence could be cut without losing meaning?",
      de: "Kein Satz ließe sich streichen, ohne Inhalt zu verlieren?",
    },
    {
      id: "no_repeats",
      en: "No idea is restated without adding something new?",
      de: "Kein Gedanke wird wiederholt, ohne etwas Neues zu bringen?",
    },
    {
      id: "length_fits",
      en: "The length fits what this speech needs (the TARGET LENGTH when one is given)?",
      de: "Die Länge passt zu dem, was diese Rede braucht (zur TARGET LENGTH, falls angegeben)?",
    },
  ],
  wordPower: [
    {
      id: "strong_verbs",
      en: "Uses specific, active verbs instead of chains of “is / have / do / get”?",
      de: "Nutzt konkrete, aktive Verben statt Ketten aus „sein / haben / machen / tun“?",
    },
    {
      id: "no_cliches",
      en: "No clichés or stock phrases?",
      de: "Keine Klischees oder Floskeln?",
    },
    {
      id: "no_vague",
      en: "Avoids vague filler nouns (“things”, “stuff”, “aspects”)?",
      de: "Vermeidet vage Platzhalter („Dinge“, „Sachen“, „Aspekte“)?",
    },
    {
      id: "vivid",
      en: "At least one vivid or memorable word choice or image?",
      de: "Mindestens eine bildhafte oder einprägsame Wortwahl oder ein Bild?",
    },
  ],
  engagement: [
    {
      id: "concrete",
      en: "Contains at least one concrete example or story, not only abstractions?",
      de: "Enthält mindestens ein konkretes Beispiel oder eine Geschichte, nicht nur Abstraktes?",
    },
    {
      id: "specifics",
      en: "Uses numbers, names or other named specifics instead of “many”, “some”, “a lot”?",
      de: "Nutzt Zahlen, Namen oder andere benannte Einzelheiten statt „viele“, „manche“, „einiges“?",
    },
    {
      id: "device",
      en: "Uses at least one deliberate rhetorical device (contrast, rule of three, rhetorical question, anaphora, metaphor)?",
      de: "Setzt mindestens ein bewusstes Stilmittel ein (Kontrast, Dreierfigur, rhetorische Frage, Anapher, Metapher)?",
    },
  ],
  audienceFocus: [
    {
      id: "you_language",
      en: "Speaks to the listener directly (“you”, “we”) at least in places?",
      de: "Spricht die Zuhörer zumindest stellenweise direkt an („du“, „Sie“, „wir“)?",
    },
    {
      id: "asks_listener",
      en: "Asks the listener a question, or invites them to imagine or do something?",
      de: "Stellt den Zuhörern eine Frage oder lädt sie ein, sich etwas vorzustellen oder etwas zu tun?",
    },
    {
      id: "relevance",
      en: "Says why this matters to the people listening?",
      de: "Sagt, warum das für die Zuhörenden wichtig ist?",
    },
  ],
};

/** A reply whose rubric is missing or malformed — a failure, never a guess. */
export class RubricError extends Error {}

/**
 * Whether a check counts as passed. A "yes" with no quote under it counts as
 * "no": the quote is what makes the verdict checkable.
 */
export function checkPassed(check: unknown): boolean {
  if (typeof check !== "object" || check === null) return false;
  const c = check as { evidence?: unknown; pass?: unknown };
  return c.pass === true && typeof c.evidence === "string" && c.evidence.trim().length > 0;
}

/** 0–100 for `passed` of `total` checks, on the fixed linear mapping. */
export function scoreFromShare(passed: number, total: number): number {
  if (total <= 0) throw new RubricError("no checks");
  const share = Math.max(0, Math.min(1, passed / total));
  return Math.round(RUBRIC_SCORE_NONE_PASSED + (RUBRIC_SCORE_ALL_PASSED - RUBRIC_SCORE_NONE_PASSED) * share);
}

/**
 * The score for one metric's checks. Throws RubricError when any required
 * check is absent or not an object with a string `evidence` and a boolean
 * `pass`: a half-filled rubric must go to retry, not be scored as if the
 * missing checks had failed.
 */
export function scoreMetric(metric: RubricMetric, result: unknown): number {
  if (typeof result !== "object" || result === null) throw new RubricError(`${metric}: no checks`);
  const checks = result as Record<string, unknown>;
  const defs = RUBRIC[metric];
  for (const def of defs) {
    const c = checks[def.id] as { evidence?: unknown; pass?: unknown } | undefined;
    if (typeof c !== "object" || c === null || typeof c.evidence !== "string" || typeof c.pass !== "boolean") {
      throw new RubricError(`${metric}.${def.id}: missing or malformed`);
    }
  }
  return scoreFromShare(defs.filter((d) => checkPassed(checks[d.id])).length, defs.length);
}

/** Cut a snippet to EVIDENCE_MAX_WORDS words, keeping what was quoted. */
export function trimEvidence(text: string): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words.length <= EVIDENCE_MAX_WORDS ? words.join(" ") : `${words.slice(0, EVIDENCE_MAX_WORDS).join(" ")}…`;
}

/** The yes/no list for one metric, as the system prompt prints it. */
export function rubricPrompt(lang: "en" | "de"): string {
  return RUBRIC_METRICS.map((metric) => {
    const lines = RUBRIC[metric].map((d, i) => `    ${i + 1}. ${d.id}: ${d[lang]}`);
    return `  • "${metric}":\n${lines.join("\n")}`;
  }).join("\n");
}
