import type { AudioTrace, Lang, Metrics, PauseEvent, SpeechSegment } from "./types";
import { analyzeVocal } from "./vocal";

/**
 * Deterministic speech metrics. Everything here is computed client-side from
 * the transcript + timing so pace/filler/fluency numbers never drift between
 * sessions the way LLM-judged scores can.
 */

/**
 * A phrase lives in exactly one of FILLERS and HEDGES. "kind of", "sort of",
 * "irgendwie" and "oder so" are hedges — they soften a claim — so they are
 * charged to Confidence only. They used to be in both lists, which charged one
 * utterance to Fluency and to Confidence at once.
 */
export const FILLERS: Record<Lang, { single: string[]; multi: string[]; segmentInitial: string[] }> = {
  en: {
    single: ["um", "uh", "er", "erm", "ah", "hmm", "basically", "literally"],
    multi: ["you know", "i mean"],
    segmentInitial: ["so", "well", "like", "actually"],
  },
  de: {
    single: ["äh", "ähm", "öh", "öhm", "hm", "halt", "quasi", "sozusagen", "gell", "ne"],
    multi: ["keine ahnung", "und so weiter", "im prinzip", "sag ich mal"],
    segmentInitial: ["also", "ja", "naja"],
  },
};

/**
 * Hedge words and phrases that read as tentative. Counted on-device so the
 * Confidence metric has a deterministic anchor next to the AI's judgment.
 */
export const HEDGES: Record<Lang, { single: string[]; multi: string[] }> = {
  en: {
    single: ["maybe", "perhaps", "possibly", "probably", "hopefully", "somewhat"],
    multi: ["i think", "i guess", "i suppose", "i feel like", "kind of", "sort of", "i'm not sure", "im not sure", "or something"],
  },
  de: {
    single: ["vielleicht", "eventuell", "möglicherweise", "wahrscheinlich", "hoffentlich", "irgendwie"],
    multi: ["ich glaube", "ich denke", "ich schätze", "oder so", "ich bin mir nicht sicher", "würde ich sagen"],
  },
};

/**
 * Softeners: words that shrink what the speaker is about to say ("I just
 * wanted to…", "sorry, but…"). They are their own category — never a filler,
 * never a hedge — and are charged to Confidence only (see progression.ts).
 * "a little bit" and "ein bisschen" live here, not in HEDGES, so no phrase is
 * ever charged twice.
 *
 * `always` phrases weaken wherever they appear. `positional` ones are
 * ambiguous words that are counted only in a clearly weakening position, see
 * countSofteners.
 */
export const SOFTENERS: Record<Lang, { always: string[]; positional: string[] }> = {
  en: {
    always: ["sorry", "i was going to say"],
    positional: ["just", "a little bit"],
  },
  de: {
    always: ["tut mir leid", "entschuldigung"],
    positional: ["nur", "eigentlich", "ein bisschen"],
  },
};

/** "just" weakens after a first-person subject or a linking verb: "I just wanted", "it's just". */
const JUST_PRECEDERS = new Set([
  "i", "we", "i'm", "im", "i'd", "id", "i'll", "ill", "we're", "were", "we'd", "we'll",
  "it's", "its", "that's", "thats", "this", "is", "was", "am", "are", "it",
]);
/** …unless it is followed by a word that gives it another sense: "just like", "just in time", "just now". */
const JUST_NOT_BEFORE = new Set(["like", "as", "in", "now", "then", "before", "after", "about", "enough", "right", "so", "because", "when", "over", "under", "around"]);

/** German "nur" weakens after "ich wollte nur", "es ist nur"; not in "nicht nur", "nur wenn". */
const NUR_PRECEDERS = new Set([
  "ich", "wir", "wollte", "wollten", "möchte", "möchten", "will", "wollen", "wäre", "ist", "war", "sind", "das", "es",
]);
const NUR_NOT_BEFORE = new Set(["wenn", "noch", "dann", "weil", "dass", "damit", "wer", "was", "wie", "falls", "sobald", "sondern"]);

/** "eigentlich" is a question particle after these ("was ist das eigentlich?"). */
const EIGENTLICH_QUESTION_PRECEDERS = new Set(["was", "wer", "wie", "wo", "warum", "wann", "wieso", "weshalb", "wen", "wem", "woher", "wohin"]);

/** "like" as a filler, excluding the verb ("I like", "you'd like", …). */
const LIKE_VERB_PRECEDERS = new Set(["i", "you", "we", "they", "would", "d", "not", "dont", "don't", "really"]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[.,!?;:"()„“”‚’]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/** Whole-word occurrences of each multi-word phrase in `joined` (words separated by single spaces). */
function countPhrases(joined: string, phrases: string[], bump: (phrase: string) => void) {
  for (const phrase of phrases) {
    let idx = 0;
    while ((idx = joined.indexOf(phrase, idx)) !== -1) {
      const before = idx === 0 || joined[idx - 1] === " ";
      const after = idx + phrase.length === joined.length || joined[idx + phrase.length] === " ";
      if (before && after) bump(phrase);
      idx += phrase.length;
    }
  }
}

export function countFillers(segments: SpeechSegment[], lang: Lang) {
  const cfg = FILLERS[lang];
  const counts: Record<string, number> = {};
  const bump = (w: string) => {
    counts[w] = (counts[w] ?? 0) + 1;
  };

  // Count over the whole transcript, not per recognition segment. Segments are
  // an artifact of how the engine happened to chunk the audio — Chrome emits
  // long multi-sentence ones, iOS Safari one per utterance — so anything keyed
  // to a segment boundary made the same speech score differently by browser,
  // and filler score feeds fluency and therefore XP.
  const words = tokenize(segments.map((s) => s.text).join(" "));
  const joined = words.join(" ");

  countPhrases(joined, cfg.multi, bump);

  words.forEach((w, i) => {
    if (cfg.single.includes(w)) {
      bump(w);
      return;
    }
    // Discourse markers ("so", "well" / "also", "ja") only read as filler at
    // the start of a thought. Approximated by clause position: the first word
    // overall, or one following a clause-ending word.
    if (cfg.segmentInitial.includes(w) && w !== "like" && startsClause(words, i)) {
      bump(w);
      return;
    }
    if (lang === "en" && w === "like") {
      if (isFillerLike(words, i)) bump("like");
    }
  });

  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return { total, counts };
}

/**
 * Whether the word at `i` opens a clause. Punctuation is gone by this point
 * (the recognizer rarely supplies it anyway), so this leans on conjunctions and
 * the sentence start rather than pretending to parse.
 */
/**
 * Words after which a new thought plausibly starts. "and", "or", "so" and
 * "also" are deliberately absent: they chain what follows onto the clause
 * before ("prices rose and so demand fell", "did it so well"), so a "so" or
 * "well" behind them is ordinary grammar far more often than a filler.
 */
const CLAUSE_BREAKERS = new Set([
  "but", "because", "then", "however",
  "aber", "denn", "weil", "dann",
]);

function startsClause(words: string[], i: number): boolean {
  if (i === 0) return true;
  return CLAUSE_BREAKERS.has(words[i - 1]);
}

/**
 * Filler "like" versus its legitimate senses.
 *
 * The old rule only excluded the verb ("I like"), so every comparative use —
 * "looks like", "feels like", "something like that" — was scored as a
 * disfluency, while the most recognisable filler use of all, a clause-initial
 * "Like, I was thinking…", was excluded outright. This inverts it: decide from
 * the word BEFORE being a comparative/verb trigger, which is what actually
 * distinguishes them.
 */
const LIKE_LEGITIMATE_PRECEDERS = new Set([
  ...LIKE_VERB_PRECEDERS,
  "looks", "look", "looked", "looking",
  "feels", "feel", "felt", "feeling",
  "sounds", "sound", "sounded",
  "seems", "seem", "seemed",
  "tastes", "taste", "smells", "smell",
  "something", "anything", "nothing", "somebody", "someone",
  "just", "more", "much", "exactly", "almost", "kind", "sort",
  "acts", "act", "acting", "behaves", "behave",
  "is", "was", "are", "were", "be", "been", "being",
]);

function isFillerLike(words: string[], i: number): boolean {
  const prev = words[i - 1];
  if (i === 0) return true; // clause-initial "Like, …"
  if (LIKE_LEGITIMATE_PRECEDERS.has(prev ?? "")) return false;
  return true;
}

export function countHedges(segments: SpeechSegment[], lang: Lang) {
  const cfg = HEDGES[lang];
  const counts: Record<string, number> = {};
  const bump = (w: string) => {
    counts[w] = (counts[w] ?? 0) + 1;
  };

  // Over the whole transcript, not per segment, for the same reason as
  // fillers: where the engine happens to cut the audio must not decide whether
  // "I | think" is one hedge or none.
  const words = tokenize(segments.map((s) => s.text).join(" "));
  countPhrases(words.join(" "), cfg.multi, bump);
  for (const w of words) if (cfg.single.includes(w)) bump(w);

  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return { total, counts };
}

/**
 * Softeners in a weakening position. Over the whole transcript, like fillers
 * and hedges, so where the engine cuts the audio cannot change the count.
 *
 * Positional rules (the same word is innocent elsewhere):
 *  - "just": after a first-person subject or linking verb, or opening the
 *    thought, and not before "like / as / in / now …".
 *  - "a little bit": not a quantity ("a little bit of salt").
 *  - "nur": after "ich wollte / es ist …", not in "nicht nur", "nur wenn".
 *  - "eigentlich": not as a question particle ("was ist das eigentlich").
 *  - "ein bisschen": not before a noun ("ein bisschen Zeit"); German nouns are
 *    capitalised, so this reads the original spelling.
 */
export function countSofteners(segments: SpeechSegment[], lang: Lang) {
  const cfg = SOFTENERS[lang];
  const counts: Record<string, number> = {};
  const bump = (w: string) => {
    counts[w] = (counts[w] ?? 0) + 1;
  };

  const original = segments
    .map((s) => s.text)
    .join(" ")
    .replace(/[.,!?;:"()„“”‚’]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const words = original.map((w) => w.toLowerCase());

  // Phrases. Each match is located by word index so its neighbours can be read.
  const phrases = [...cfg.always, ...cfg.positional.filter((p) => p.includes(" "))];
  for (const phrase of phrases) {
    const parts = phrase.split(" ");
    for (let i = 0; i + parts.length <= words.length; i++) {
      if (!parts.every((part, j) => words[i + j] === part)) continue;
      const next = words[i + parts.length];
      const nextOriginal = original[i + parts.length];
      if (phrase === "a little bit" && next === "of") continue;
      if (phrase === "ein bisschen" && nextOriginal !== undefined && /^\p{Lu}/u.test(nextOriginal)) continue;
      bump(phrase);
      i += parts.length - 1;
    }
  }

  words.forEach((w, i) => {
    const prev = words[i - 1];
    const next = words[i + 1];
    if (lang === "en" && w === "just") {
      const opensThought = i === 0 || CLAUSE_BREAKERS.has(prev);
      if ((opensThought || JUST_PRECEDERS.has(prev)) && !JUST_NOT_BEFORE.has(next ?? "")) bump("just");
    } else if (lang === "de" && w === "nur") {
      if (prev !== undefined && NUR_PRECEDERS.has(prev) && prev !== "nicht" && !NUR_NOT_BEFORE.has(next ?? "")) bump("nur");
    } else if (lang === "de" && w === "eigentlich") {
      // A question word within the three words before it makes it a question
      // particle ("was ist das eigentlich").
      if (!words.slice(Math.max(0, i - 3), i).some((p) => EIGENTLICH_QUESTION_PRECEDERS.has(p))) bump("eigentlich");
    }
  });

  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return { total, counts };
}

/**
 * Words-per-minute over time, from the finalized segment timestamps. Buckets
 * the speech into ~15–30s windows so the sparkline reads as a delivery arc,
 * not noise. Returns [] when there's too little timing data to be honest.
 */
export function wpmSeries(segments: SpeechSegment[], durationSec: number): number[] {
  if (durationSec < 20 || segments.length < 2) return [];
  // Floor of 2, not 3: forcing 3 bins on a 20-second recording gave 6.7s
  // windows, where a single recognition burst reads as a pace spike and the
  // 3-point smoothing has nothing to smooth. Keeps buckets >=10s throughout.
  const bins = Math.max(2, Math.min(12, Math.round(durationSec / 20)));
  const binMs = (durationSec * 1000) / bins;
  const counts = new Array(bins).fill(0) as number[];
  for (const seg of segments) {
    const words = tokenize(seg.text).length;
    // A segment's timestamp marks when it finalized — attribute its words there.
    const bin = Math.min(bins - 1, Math.floor(seg.t / binMs));
    counts[bin] += words;
  }
  const perMinute = 60_000 / binMs;
  const raw = counts.map((c) => c * perMinute);
  // Light 3-point smoothing: recognition finalizes in bursts, delivery doesn't.
  return raw.map((v, i) => {
    const window = [raw[i - 1], v, raw[i + 1]].filter((x): x is number => x !== undefined);
    return Math.round(window.reduce((a, b) => a + b, 0) / window.length);
  });
}

/** Longest stretch of speech without a detected pause, in whole seconds. */
export function cleanSpeechSeconds(pauses: PauseEvent[], durationSec: number): number {
  const cuts = [...pauses].sort((a, b) => a.atMs - b.atMs);
  let longest = 0;
  let cursor = 0;
  for (const p of cuts) {
    longest = Math.max(longest, p.atMs - cursor);
    cursor = p.atMs + p.durationMs;
  }
  longest = Math.max(longest, durationSec * 1000 - cursor);
  return Math.max(0, Math.round(longest / 1000));
}

/**
 * Words that stutter. A stumble lands on the small connective words ("the the",
 * "and and", "we we"); repetition of a content word ("never never never",
 * "very very good") is almost always chosen — emphasis, or a rule of three —
 * and counting it would mark down exactly what the coach praises.
 */
const STUTTER_WORDS: Record<Lang, Set<string>> = {
  en: new Set([
    "i", "a", "an", "the", "and", "but", "or", "so", "to", "of", "in", "on", "at", "for", "with", "as", "by", "from",
    "is", "are", "was", "were", "be", "it", "its", "this", "that", "these", "those", "we", "you", "he", "she", "they",
    "my", "our", "your", "his", "her", "their", "if", "when", "because", "have", "has", "had", "do", "can", "will", "would",
    "should", "could", "not", "there", "what", "which", "who", "then", "than", "just", "also", "me", "us", "them",
  ]),
  de: new Set([
    "ich", "du", "er", "sie", "es", "wir", "ihr", "und", "aber", "oder", "der", "die", "das", "den", "dem", "des", "ein", "eine",
    "einen", "einem", "zu", "in", "im", "an", "auf", "von", "mit", "für", "bei", "nach", "aus", "ist", "sind", "war", "waren",
    "dass", "wenn", "weil", "auch", "nicht", "so", "also", "ja", "mein", "meine", "unser", "mir", "mich", "uns", "dann", "da",
    "hat", "habe", "haben", "kann", "wird", "wurde", "man", "was", "wie", "wo",
  ]),
};

/**
 * German article and pronoun forms that legitimately follow each other:
 * "das sind die, die ich meine", "dass das das Beste ist". With no punctuation
 * in the transcript there is no telling that from a stutter, and marking
 * correct grammar down is the worse error, so these are not counted.
 */
const GRAMMATICAL_DOUBLES_DE = new Set(["der", "die", "das", "den", "dem", "sie"]);

export function countRepetitions(text: string, lang: Lang = "en") {
  const words = tokenize(text);
  let count = 0;
  const examples: string[] = [];
  for (let i = 1; i < words.length; i++) {
    const w = words[i];
    if (w !== words[i - 1]) continue;
    // Single letters are recognition artifacts ("a a"), except the pronoun "I":
    // "I I think" is the commonest stutter there is.
    if (w.length < 2 && w !== "i") continue;
    if (!STUTTER_WORDS[lang].has(w)) continue;
    if (lang === "de" && GRAMMATICAL_DOUBLES_DE.has(w)) continue;
    count++;
    if (examples.length < 4) examples.push(`${w} ${w}`);
  }
  // Immediate bigram stutters: "I went I went"
  for (let i = 3; i < words.length; i++) {
    // A run of one repeated word ("that that that that") already counted above;
    // matching it here too inflated the rate for the single worst stutter.
    if (words[i] === words[i - 1]) continue;
    if (words[i] === words[i - 2] && words[i - 1] === words[i - 3]) {
      count++;
      if (examples.length < 4) examples.push(`${words[i - 3]} ${words[i - 2]} ${words[i - 3]} ${words[i - 2]}`);
      // Step 2 in total so "A B A B A B" counts as 2 repeats, not 3.
      i += 1;
    }
  }
  return { count, examples };
}

export const PACE_BAND: Record<Lang, [number, number]> = {
  en: [115, 165],
  de: [105, 155],
};

export function paceScore(wpm: number, lang: Lang): number {
  const [lo, hi] = PACE_BAND[lang];
  if (wpm >= lo && wpm <= hi) return 100;
  const dist = wpm < lo ? lo - wpm : wpm - hi;
  return Math.max(20, Math.round(100 - dist * 1.2));
}

export function fillerScore(perMin: number): number {
  return Math.max(15, Math.min(100, Math.round(100 - perMin * 8)));
}

export function fluencyScore(repsPer100Words: number): number {
  return Math.max(20, Math.min(100, Math.round(100 - repsPer100Words * 12)));
}

/**
 * With a measured microphone trace, Pace is 60% the words-per-minute band and
 * 40% how well the pauses were sized and placed. Without one it is the
 * words-per-minute band alone, as before.
 */
export const PACE_WPM_WEIGHT = 0.6;

/** A speaking window shorter than this is a burst, not a speaking rate. */
const MIN_WINDOW_SEC = 5;

export function computeMetrics(input: {
  segments: SpeechSegment[];
  pauses: PauseEvent[];
  durationSec: number;
  lang: Lang;
  /** First word heard to last, in seconds; the basis for wpm and per-minute rates. */
  speakingSec?: number | null;
  /** Set when any of the transcript was typed rather than spoken. */
  typed?: boolean;
  /** The microphone trace for the whole take, when the browser could analyse it. */
  audio?: AudioTrace;
  /** Silences between legs, when the user paused the take (the mic was off). */
  pausedGaps?: PauseEvent[];
}): Metrics {
  const { segments, pauses, durationSec, lang } = input;
  const transcript = segments.map((s) => s.text).join(" ");
  const words = tokenize(transcript);
  const wordCount = words.length;
  // Rates are per minute of speaking: from the first word to the last, so the
  // seconds spent reading the prompt or thinking before the first word don't
  // read as a slow speaker. Anything under MIN_WINDOW_SEC (a typed burst, a
  // lone phrase) or longer than the recording is not a trustworthy window.
  const spoken = input.speakingSec ?? null;
  const useWindow = spoken !== null && spoken >= MIN_WINDOW_SEC && spoken <= durationSec;
  const minutes = Math.max((useWindow ? spoken : durationSec) / 60, 1 / 60);
  const wpm = Math.round(wordCount / minutes);

  const fillers = countFillers(segments, lang);
  const perMin = +(fillers.total / minutes).toFixed(1);
  const hedges = countHedges(segments, lang);
  const softeners = countSofteners(segments, lang);
  const reps = countRepetitions(transcript, lang);
  const repsPer100 = wordCount > 0 ? (reps.count / wordCount) * 100 : 0;

  // Measured from the audio; null (and so absent) for typed answers, an
  // unsupported microphone, or too little speech to measure honestly.
  const vocal = !input.typed && input.audio ? analyzeVocal(input.audio, segments, input.pausedGaps ?? []) : null;
  const wpmScore = wordCount > 0 ? paceScore(wpm, lang) : 0;
  const pace = vocal && wordCount > 0 ? Math.round(PACE_WPM_WEIGHT * wpmScore + (1 - PACE_WPM_WEIGHT) * vocal.pauseScore) : wpmScore;

  const unique = new Set(words).size;
  const avgWordLen = wordCount > 0 ? +(words.join("").length / wordCount).toFixed(1) : 0;

  return {
    durationSec: Math.round(durationSec),
    ...(useWindow ? { speakingSec: Math.round(spoken) } : {}),
    wordCount,
    wpm,
    fillers: { total: fillers.total, perMin, counts: fillers.counts },
    repetitions: reps,
    pauses: {
      count: pauses.length,
      longestMs: pauses.reduce((m, p) => Math.max(m, p.durationMs), 0),
    },
    cleanSpeechSec: cleanSpeechSeconds(pauses, durationSec),
    vocab: {
      unique,
      ttr: wordCount > 0 ? +(unique / wordCount).toFixed(2) : 0,
      avgWordLen,
    },
    hedges: { total: hedges.total, perMin: +(hedges.total / minutes).toFixed(1), counts: hedges.counts },
    softeners: { total: softeners.total, perMin: +(softeners.total / minutes).toFixed(1), counts: softeners.counts },
    ...(input.typed ? { typed: true } : {}),
    ...(vocal ? { vocal, paceWpmScore: wpmScore } : {}),
    paceScore: pace,
    fillerScore: wordCount > 0 ? fillerScore(perMin) : 0,
    fluencyScore: wordCount > 0 ? fluencyScore(repsPer100) : 0,
  };
}
