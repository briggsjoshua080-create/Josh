# Filler detection: research and recommendation (Phase 3)

Research only. No app code was changed for this phase.

## 1. Why the app misses fillers

The app counts fillers in the text the phone's speech recogniser returns
(`FILLERS` in `src/lib/metrics.ts`). Chrome and Safari recognisers are built to
produce clean text, so they usually drop "um", "uh", "äh", "ähm" before the app
ever sees them. The app can only count what is left in the transcript.
Evidence so far: a 43-second German take showed "0 Füllwörter".

Consequence: the filler count is a floor, not the true number, and it feeds
Fluency (and through it XP). A speaker who says "ähm" ten times can score as
fluent.

## 2. Test to run first (measure before choosing)

Josh records five clips in the app, about 30 seconds each, speaking normally:

| Clip | Language | True filler count to aim for |
| --- | --- | --- |
| 1 | English | 5 to 6, mostly "um" and "uh" |
| 2 | English | 8 to 10, mixed "like", "you know", "um" |
| 3 | English | 0 (control: speak cleanly) |
| 4 | German | 5 to 6, "äh" and "ähm" |
| 5 | German | 8 to 10, mixed "also", "halt", "äh" |

For each clip, write down the true count straight after recording (say it aloud
as you go, or note it on paper). Then send a screenshot of the result screen
showing the "Füllwörter" number and the transcript ("Transkript" section).

Comparison table to fill in (app count vs true count):

| Clip | True | App count | Missed | Share found |
| --- | --- | --- | --- | --- |
| 1 to 5 | | | | |

Decision rule: if the app finds at least 70% of true fillers, keep it and only
relabel. If it finds less, add a verbatim transcription step (section 3).

## 3. Option: CrisperWhisper (verbatim speech recognition)

What it is: a Whisper model fine-tuned to keep fillers, repetitions and cut-off
words. Output example from its README:
`[um] so we we need to, to reschedule the th- thursday meeting`. Fillers come
back as tagged tokens, which is far easier to count reliably than guessing.

Facts from the README (version 2.1.0), vendor-reported and not independently
verified:

- Languages: German and English are both in its benchmark. The word-timing
  aligner is English only.
- Vendor "disfluency F1" averaged over ten languages: 87.8 (standard 2.0),
  93.5 (Pro), versus 64.8 for CrisperWhisper 1.0 and 30 to 79 for the other
  commercial services listed.
- Sizes: large, turbo, medium, small. Turbo is the fastest with some quality
  loss. No parameter counts or GPU memory figures are published in the README.
- Runs through CTranslate2 (fastest on an NVIDIA GPU, Linux) or PyTorch (CPU
  possible but slow). No ONNX, browser or transformers.js support is mentioned.
- No hosted API from the vendor.

Licence (the deciding fact for a product):

- Inference code: MIT.
- Model weights: "Nyra Health Non-Commercial Research License", commercial use
  needs a separate licence from Nyra. Pro models are commercial-licence only.
  Fakundiae is a product, so using the weights without a licence is not
  allowed. This must be settled with the vendor before any launch.

Hosting cost (estimate, check current prices):

- The unofficial Replicate listing `collectiveai-team/crisperwhisper` runs on
  an A100 (80 GB) at about $0.0014 per second. Its page says runs typically
  finish within 9 minutes, which is a ceiling, not an average. The real per-run
  price is not published here. Formula: price per speech = seconds the GPU runs
  x $0.0014. At an assumed 20 to 60 seconds of GPU time for a two-minute
  speech, that is roughly $0.03 to $0.08 per speech. Measure it with the five
  test clips before trusting this.
- Cold starts add time and cost. A speech coach needs an answer in seconds.
- Also unresolved: the unofficial Replicate listing's licence status.

Simple architecture if chosen:

1. The app records audio as today (and keeps the on-device Phase 2 analysis).
2. After the take, the app uploads the audio once to a new serverless endpoint.
   This conflicts with the Phase 2 promise "audio never leaves the phone", so
   the privacy copy, consent and retention (delete immediately after
   transcription) must change, and Josh must approve that explicitly.
3. The endpoint sends it to the hosted model and returns tagged text and filler
   count, never storing the audio.
4. The app uses that count for Fluency, and the verbatim text for the coach.
5. Same rate limits and one-request-per-session rule as the coach.

## 4. transformers.js (Whisper in the browser) does not solve it

Standard Whisper models, including the ones transformers.js ships, are trained
to drop fillers, so running them on the phone gives the same problem as the
phone's own recogniser. A prompt trick (starting the transcription with a
sentence containing "umm" and "hmm") sometimes makes Whisper keep fillers, but
only occasionally and I found no confirmation that transformers.js supports it.
CrisperWhisper has no browser build. Browser-side download size and speed on a
phone are further problems. Not recommended.

## 5. Recommendation

1. Now (no new infrastructure): relabel the number as "at least N detected".
   Where the app shows "0 Füllwörter", show "0 erkannt" with a short note that
   the phone's speech recogniser hides many fillers. English and German get the
   same treatment. Do not let a low count raise the Fluency score unchecked:
   keep Fluency anchored to restarts and hesitation pauses too (already part of
   the rubric).
2. Run the five-clip test above to measure the real gap.
3. If the gap is large (below 70% found), ask Nyra for a commercial licence and
   price, then build the upload step in section 3 as a separate, opt-in feature.
4. Do not build anything on transformers.js.

## 6. Open questions

- Commercial licence terms and price from Nyra.
- Real GPU seconds per speech (needs the test clips).
- Whether Josh accepts audio leaving the phone for an opt-in feature.
- Whether iPhone Safari drops fillers the same way as Chrome (test on the same
  phone Josh uses).

Sources: github.com/nyrahealth/CrisperWhisper (README 2.1.0),
replicate.com/collectiveai-team/crisperwhisper and replicate.com/pricing,
arxiv.org/abs/2408.16589 (CrisperWhisper paper), OpenAI Whisper community
thread "About filler words detection".
