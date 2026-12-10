# How the feedback system works (scoreVersion 2, after Phases 1 and 2)

Written from the code. If this and the code disagree, the code wins.

## Eleven metrics, two groups
- **Delivery**: Pace, Fluency, Confidence, Vocal variety (`DELIVERY_KEYS` in `src/lib/progression.ts`).
- **Content**: Clarity, Message, Structure, Conciseness, Word power, Engagement, Audience focus.

**Overall = round(0.4 × mean(Delivery) + 0.6 × mean(Content))**. Persuasion and debate use 0.3 / 0.7
(`DELIVERY_WEIGHT_BY_CATEGORY`). A group averages only the metrics that exist (typed answers have no Pace).
The overall stays empty until every scorable metric has a score.

## Where each score comes from
| Metric | Source |
|---|---|
| Pace | On-device: 60% words per minute against a band + 40% pause quality (words per minute alone when there is no audio analysis). Never judged by Claude. |
| Vocal variety | On-device, from the audio: pitch and volume variation against bands. Left out of the average for typed answers and when the microphone cannot be analysed. |
| Fluency | 70% on-device (fillers, repetitions) + 30% Claude rubric. |
| Confidence | Claude rubric − hedge penalty (3 points per hedge per minute, max 20) − softener penalty (2 per minute, max 10). |
| The other seven | Claude rubric only. |

## The rubric (`server/rubric.ts`)
Claude answers 3 to 4 yes/no checks per metric. For each it writes a verbatim quote (under 15 words) **first**,
then the verdict. A "yes" with no quote counts as "no". The server turns the share passed into a score:
`30 + 65 × share` (none passed = 30, all passed = 95). A reply with any check missing is a failure (HTTP 502
`bad_report`) and the app shows its retry card. The model's temperature is not set: models after Opus 4.6 reject it.

## Audio analysis (`src/lib/vocal.ts`, `src/lib/vocalSampler.ts`)
While recording, the same microphone stream feeds an analyser read 20 times a second. Per frame the app keeps the level
(dB) and, for clearly voiced frames (`pitchy`, McLeod method, clarity 0.9 or more), the pitch in semitones. The audio is
never stored or sent; only the numbers below go to `/api/feedback`.
- **Pitch variation**: standard deviation in semitones around the speaker's own median, so any voice is treated alike.
  Full marks for 2.5 to 5 semitones, a flat voice (under about 1) scores low, wild swings above 5 ease off to 70.
- **Volume variation**: standard deviation of the level over speaking frames, band 3 to 7 dB. Weighs 30% (pitch 70%),
  because phone gain control narrows volume.
- **Pauses**: silences of 350 ms or more, relative to the speaker's own loud level. Count, median length, number of two
  seconds or more, and (only when the recogniser gives at least four segments) the share sitting at sentence ends.
  Pause quality scores the rate (3 to 16 a minute), the length (median 0.5 to 1.4 s, no dead air) and the placement.
- Less than 12 s of speech or 4 s of voiced sound: no measurement, and vocal variety is left out.
- Claude is told the numbers are measured and must not be re-scored; it may quote them in its coaching text.

## Softeners (`src/lib/metrics.ts`)
Counted separately from fillers and hedges, only in a weakening position: "just", "a little bit", "sorry",
"I was going to say"; "nur", "eigentlich", "ein bisschen", "tut mir leid", "entschuldigung". No phrase is in two lists.

## Grade, trend, XP
- Letter: unchanged bands (`src/lib/grade.ts`). Under it: points above/below the mean of your last three scored sessions
  (needs two, same scoring version), plus a note that AI-judged parts vary slightly. Progress shows the letter of the
  average of the last ten sessions.
- **XP** = round(overall² ÷ 10) + word of the day (20) + improvement bonus (30, overall at least 3 above recent form)
  + daily practice bonus (15). The two new bonuses are each paid once per calendar day.
- **Drill**: one 60-second exercise tied to the first improvement. The next analysis checks whether it was done.

## Old sessions
Stored sessions keep their scores. `scoreVersion` absent = 1: equal mean of the original eight, never recomputed.
Recent form and the improvement bonus only compare sessions of the same version.

## Worked example
Metrics: pace 90, filler score 80, fluency score 90, 1 hedge/min, 1 softener/min.
Rubric passes: fluency 2/3 → 73, confidence 2/3 → 73, clarity 3/4 → 79, message 2/4 → 63, structure 3/4 → 79,
conciseness 3/3 → 95, word power 2/4 → 63, engagement 2/3 → 73, audience focus 1/3 → 52.

| Metric | Score |
|---|---|
| Pace | 90 |
| Fluency | 0.7 × 85 + 0.3 × 73 = 81 |
| Confidence | 73 − 3 − 2 = 68 |
| Clarity / Message / Structure | 79 / 63 / 79 |
| Conciseness / Word power / Engagement / Audience | 95 / 63 / 73 / 52 |

Delivery = (90 + 81 + 68) / 3 = 79.67. Content = 504 / 7 = 72. Overall = 0.4 × 79.67 + 0.6 × 72 = **75** (B).
XP = round(75² ÷ 10) = 563, plus 15 daily practice = **578**. This is checked in `tests/lib/scoring.test.ts`.
