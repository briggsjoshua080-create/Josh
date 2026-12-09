# How the feedback system works (scoreVersion 2, after Phase 1)

Written from the code. If this and the code disagree, the code wins.

## Ten metrics, two groups
- **Delivery**: Pace, Fluency, Confidence (`DELIVERY_KEYS` in `src/lib/progression.ts`).
- **Content**: Clarity, Message, Structure, Conciseness, Word power, Engagement, Audience focus.

**Overall = round(0.4 × mean(Delivery) + 0.6 × mean(Content))**. Persuasion and debate use 0.3 / 0.7
(`DELIVERY_WEIGHT_BY_CATEGORY`). A group averages only the metrics that exist (typed answers have no Pace).
The overall stays empty until every scorable metric has a score.

## Where each score comes from
| Metric | Source |
|---|---|
| Pace | On-device: words per minute against a band. Never judged by Claude. |
| Fluency | 70% on-device (fillers, repetitions) + 30% Claude rubric. |
| Confidence | Claude rubric − hedge penalty (3 points per hedge per minute, max 20) − softener penalty (2 per minute, max 10). |
| The other seven | Claude rubric only. |

## The rubric (`server/rubric.ts`)
Claude answers 3 to 4 yes/no checks per metric. For each it writes a verbatim quote (under 15 words) **first**,
then the verdict. A "yes" with no quote counts as "no". The server turns the share passed into a score:
`30 + 65 × share` (none passed = 30, all passed = 95). A reply with any check missing is a failure (HTTP 502
`bad_report`) and the app shows its retry card. The model's temperature is not set: models after Opus 4.6 reject it.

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
