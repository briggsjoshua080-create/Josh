# How the feedback system works

This explains what happens after a user finishes a recording: how the feedback
is produced, how the grade is calculated, and what the grade is made up of.
Everything below is taken from the code. File names are given so each claim can
be checked.

## 1. The short version

- After a recording, the app measures a few things itself (speed, filler words,
  repeated words, hedge words). These numbers are the same every time for the
  same speech.
- The transcript is also sent to Claude, which scores the things only a reader
  can judge (clarity, structure, word choice and so on).
- The app combines the two into **eight scores from 0 to 100**.
- The **overall score is the plain average of those eight**.
- The **letter grade (F to A+) is just the overall score looked up in a table**.
- The overall score also decides how much **XP** the speech earns.

## 2. Step by step: what happens after a recording

1. **The take is saved** (`src/lib/take.ts`). The app counts words, speed,
   fillers, repetitions, hedges and pauses on the device
   (`src/lib/metrics.ts`). At this point there is no overall score yet, and
   the XP is "pending". The app does not hand out XP before the AI analysis
   is done.
2. **The Feedback screen asks the server for a report**
   (`src/screens/Feedback.tsx`, `src/lib/feedback.ts`). It sends to
   `/api/feedback`:
   - the speaking prompt and the transcript
   - the on-device numbers
   - the scenario's category, difficulty and target length (if the scenario still exists)
   - the user's last 3 analysed sessions with the fixes they were given
   - the word of the day
3. **The server asks Claude** (`server/coach.ts`). The API key stays on the
   server and the browser never sees it. Claude must answer with a fixed JSON
   structure (see section 5). Nothing is stored on the server.
4. **The app blends the numbers** (`computeEight` in `src/lib/progression.ts`),
   works out the overall score, the letter grade and the XP, and saves the
   report and the scores together in one database transaction.
5. **The screen shows the result**: score ring with letter grade, XP chip,
   radar chart of the eight metrics, then one thing that worked, two things to
   fix, and a folded-away "more detail" section.

If the analysis fails (offline, timeout, rate limit), the speech is still
saved. Only Pace and Fluency can be scored without the AI, so the overall
score and XP stay pending until a retry works. The screen shows a Retry
button and a plain-language reason.

## 3. What the grade is made up of

### The eight metrics

Each metric is a 0 to 100 score. The overall score weighs all eight equally.

| Metric | Where the number comes from | What it measures |
|---|---|---|
| **Pace** | App only (`paceScore`) | Words per minute against the easy-to-follow band |
| **Fluency** | 70% app, 30% Claude | Filler words, repeated words, false starts |
| **Confidence** | Claude, minus an app penalty | How assured you sound; hedge words lower it |
| **Clarity** | Claude | How easily a listener follows the ideas |
| **Structure** | Claude | Opening, body and close with clear transitions |
| **Word power** | Claude | Strong, vivid words over weak, vague ones |
| **Conciseness** | Claude | No rambling, every sentence earns its place |
| **Engagement** | Claude | Rhetorical devices, vividness, story |

So **two of the eight are mostly measured by the app, six are judged by Claude**.

### Pace (100% on-device)

The speaking rate is measured from the first spoken word to the last, so
thinking time before the first word does not count as slow speech.

- English: 115 to 165 words per minute scores **100**.
- German: 105 to 155 words per minute scores **100**.
- Outside the band the score drops by 1.2 points for every word per minute
  away from it, and never goes below 20.

Typed answers have no speaking tempo, so Pace is left out for them (see
"Special cases").

### Fluency (70% on-device, 30% Claude)

```
on-device fluency = average of (filler score, repetition score)
fluency           = 0.7 × on-device fluency + 0.3 × Claude's fluency score
```

- **Filler score** = `100 − 8 × fillers per minute`, between 15 and 100.
  Example: 3 fillers per minute gives 76.
- **Repetition score** = `100 − 12 × repeated words per 100 words`, between 20
  and 100. Example: 1 repeat per 100 words gives 88.
- Claude is told not to count fillers and repetitions again. It only judges
  what counting cannot catch: abandoned sentences, restarts, tangled
  constructions and how smoothly one idea hands over to the next.

What counts as a filler (`FILLERS` in `src/lib/metrics.ts`):

- English: um, uh, er, erm, ah, hmm, basically, literally, "you know", "I mean",
  and "so / well / like / actually" only when they start a thought.
- German: äh, ähm, öh, öhm, hm, halt, quasi, sozusagen, gell, ne,
  "keine Ahnung", "und so weiter", "im Prinzip", "sag ich mal", and
  "also / ja / naja" only when they start a thought.
- "like" is not counted when it is a real verb or a comparison ("I like it",
  "looks like").

What counts as a repetition: a small connecting word said twice in a row
("the the", "and and", "I I"), or a two-word phrase repeated ("I went I went").
Repeating a content word on purpose ("never never never") is not counted,
because that is emphasis. In German, forms like "die die" are not counted
either, because they can be correct grammar.

### Confidence (Claude, minus a hedge penalty)

```
hedge penalty = min(20, 3 × hedge words per minute)
confidence    = Claude's confidence score − hedge penalty
```

Hedge words are things like "maybe", "perhaps", "I think", "kind of",
"sort of" (German: "vielleicht", "ich glaube", "irgendwie", "oder so").
Claude is told not to lower confidence for hedges itself, so they are only
charged once. The penalty can take at most 20 points off.

A hedge phrase is either a filler or a hedge, never both, so one utterance is
never charged to two metrics.

### The other five (Claude only)

Clarity, Structure, Word power, Conciseness and Engagement are Claude's
scores, rounded and held between 0 and 100. The app does not change them.

Claude's prompt (`SYSTEM_PROMPT` in `server/coach.ts`) tells it to compare the
speech to the scenario: the length is checked against the scenario's target
range. A take far outside the range (under about two thirds of the lower end,
or over about one and a half times the upper end) must show up in the
Conciseness or Structure score.

### The overall score

```
overall = round( average of the 8 metric scores )
```

All eight count the same. The overall score only exists when every scorable
metric has a value. While any of them is still waiting for the AI, the overall
score is empty and shows "—".

### The letter grade

The grade is only a lookup on the overall score (`src/lib/grade.ts`). It adds
no extra judgement. The bands line up with the words Claude is told to use:

| Overall | Letter | Rubric word |
|---|---|---|
| 0–29 | F | needs fundamental work |
| 30–39 | D- | needs fundamental work |
| 40–44 | D | needs fundamental work |
| 45–49 | D+ | needs fundamental work |
| 50–56 | C- | developing |
| 57–63 | C | developing |
| 64–69 | C+ | developing |
| 70–74 | B- | solid |
| 75–79 | B | solid |
| 80–84 | B+ | solid |
| 85–89 | A- | compelling |
| 90–94 | A | compelling |
| 95–100 | A+ | exceptional |

The colour of the score (`src/lib/scoreColor.ts`) uses the same edges: 85 and
up is "excellent", 70 to 84 "good", 50 to 69 "fair", below 50 "weak". The same
bands are used for the colour, the letter and the coach's wording, so they
can't contradict each other.

### XP

```
XP = round( overall² ÷ 10 )  (+ 20 if the word of the day was used)
```

The square makes strong speeches worth much more: overall 40 gives 160 XP,
80 gives 640 XP, 100 gives 1,000 XP. Using the word of the day adds a flat
20 XP. XP adds up to the rank (First words, Finding your voice, Developing,
Competent, Proficient, Skilled, Polished, Compelling, Masterful, Orator).
The rank table is in `src/lib/progression.ts`.

## 4. Worked example

A speech with these on-device numbers: speaking pace inside the band, 3 fillers
per minute, 1 repetition per 100 words, 2 hedge words per minute.

| Metric | Calculation | Score |
|---|---|---|
| Pace | inside the band | 100 |
| Fluency | on-device = (76 + 88) ÷ 2 = 82. Claude says 80. 0.7 × 82 + 0.3 × 80 | 81 |
| Confidence | Claude says 78, hedge penalty = 3 × 2 = 6 | 72 |
| Clarity | Claude | 80 |
| Structure | Claude | 75 |
| Word power | Claude | 70 |
| Conciseness | Claude | 78 |
| Engagement | Claude | 72 |

Average = 628 ÷ 8 = 78.5, which rounds to an **overall score of 79 = B**.
XP = 79² ÷ 10 = 624 (644 with the word of the day).

## 5. What else is in the report

Claude's reply has a fixed shape (`REPORT_SCHEMA` in `server/coach.ts`). Only
the first row below affects the grade:

| Field | Used for | Counts toward the grade? |
|---|---|---|
| `scores` (8 values) | The eight metrics | **Yes** |
| `oneLiners` | One coaching sentence per metric, shown under the radar | No |
| `whatWorked` | Exactly 1 strength, with proof from the transcript | No |
| `improvements` | Exactly 2 fixes, most important first, each with a concrete step | No |
| `progressNote` | One sentence: did the speaker apply last session's top fix? | No |
| `tighten` | The weakest sentence and a stronger rewrite | No |
| `stylisticDevices` | Up to 2 rhetorical techniques found or suggested | No |
| `articulation`, `hardToCatch`, `cleanSpeechSeconds` | Delivery details in "more detail" | No |
| `confidenceLabel`, `confidenceNote` | Tentative, Hesitant, Steady, Assured or Commanding, with a note | No |

The report is deliberately short: **one win, two fixes**. Claude is told that
leaving a third fix unsaid is the point.

### Progress between sessions

The server is given the user's last 3 analysed sessions and the fixes they got.
Claude then writes the `progressNote`: whether the top fix from the most
recent session shows up in this transcript. It must point to evidence, say so
plainly if the fix did not happen, and never give credit the transcript does
not show. A fix that was already applied must not come back as a new fix.

The radar chart also draws the previous session's shape as an overlay, and the
Progress screen shows the rolling average of the last 10 scored speeches per
metric, with the up/down arrow being the change from the previous average.

## 6. Special cases

- **Typed answers**: there is no speaking tempo, so Pace can never be scored.
  It is left out of the average (the other seven count), so a typed take can
  still get a score and XP.
- **No AI available**: only Pace and Fluency are scored. Everything else, the
  overall score and the XP stay pending until a retry works.
- **Score range**: the 0 to 100 range is enforced by the server after Claude
  answers (`normalizeReport`), not in the JSON schema, because the AI API
  rejects min/max on integers.
- **Bad AI replies**: a reply missing any field the screen needs is treated as
  a failure and goes to the retry path. It is never stored, so one broken
  reply can't permanently break a session's feedback.
- **One request per session**: leaving the screen mid-analysis and coming back
  does not start a second paid request.
- **Limits**: requests are limited per IP (20 per 10 minutes) and per day
  (500 by default, set with `COACH_DAILY_LIMIT`). A rate-limited user is told
  to wait rather than to check their wifi.
- **Model**: `claude-sonnet-5` by default, changeable with the
  `ANTHROPIC_MODEL` setting on the server.
- **Language**: English and German each have their own coaching prompt, pace
  band and filler list. German feedback is written in German and addresses
  the user as "du".

## 7. Honest limits to be aware of

- **The six Claude-judged metrics can vary** a little between two analyses of
  the same speech. The on-device parts (Pace, most of Fluency, the hedge
  penalty) do not vary.
- **Speech recognition decides the counts.** Fillers, repetitions and hedges
  are counted from the transcript, so anything the recogniser drops or
  mishears is invisible to the grade. Articulation is only an estimate from
  transcript quality.
- **Equal weighting is a choice.** Pace counts as much as Structure, so a
  speaker with great pace and weak content still gets a mid grade. If that
  feels wrong, the place to change it is `overallFromEight` in
  `src/lib/progression.ts`.

## Where to change things

| To change | Edit |
|---|---|
| Letter grade cut-offs | `GRADE_BANDS` in `src/lib/grade.ts` |
| Colour bands | `scoreBand` in `src/lib/scoreColor.ts` |
| Pace band, filler/fluency formulas, filler and hedge lists | `src/lib/metrics.ts` |
| How the eight scores are blended, hedge penalty, overall average, XP, ranks | `src/lib/progression.ts` |
| What Claude is asked to judge, and how | `SYSTEM_PROMPT` in `server/coach.ts` |
| The shape of Claude's reply | `REPORT_SCHEMA` in `server/coach.ts` |
| What the Feedback screen shows | `src/screens/Feedback.tsx` |
