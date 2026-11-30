# Product

## Register

product

## Users

Ambitious self-improvers training their speaking voice: aspiring leaders, professionals preparing for interviews and presentations, and people who want to become compelling storytellers ("future politician, storyteller, communication expert"). They practice alone — on a phone or laptop, often in a quiet room, speaking out loud to themselves once a day. Bilingual audience: German and English, with German as a first-class citizen (not a translation afterthought). No accounts; everything stays on their device.

## Product Purpose

Fakundiae is a daily speech-training studio. Two tracks: a randomized daily challenge (tiered by account age — impromptu/debate warm-ups for the first three weeks, then the full library) with a word-of-the-day eloquence builder, and a 248-scenario practice library (pitches, toasts, interviews, debates, difficult conversations, plus 100 impromptu prompts). The user records themselves, the browser transcribes live, deterministic metrics (pace, fillers, disfluencies) are computed client-side, and Claude delivers candid, specific coaching in the user's spoken language. Success: the user comes back tomorrow because yesterday's feedback was too precise to ignore.

## Brand Personality

Composed, candid, theatrical-in-restraint. Three words: **stage, craft, candor**. The app is the empty stage and warm spotlight before a performance — quiet confidence, not gamified cheer. Feedback voice is a top speech coach: names exactly what worked and what didn't, quotes the user's own phrases back, rewrites them better. Never cruel, never vague, never exclamation-mark enthusiasm.

## Anti-references

- Generic purple-gradient "AI app" slop; glassmorphism cards; pulsing dots; hover-scale-everything; uniform fade-ins.
- Duolingo's mascot-cheer register (we borrow its polish, not its tone).
- Corporate LMS blandness (gray dashboards, progress bars as guilt).
- "AI wrapper" feedback: generic praise sandwiches, vague tips like "be more confident".

## Design Principles

1. **The stage, not the classroom.** Dark theater surfaces, one warm spotlight accent. The user's words are the show — prompts get the serif lectern treatment; chrome recedes.
2. **Candor is the product.** Feedback screens privilege specifics: quoted phrases, rewrites, exact counts. Numbers earn trust by being deterministic where they can be.
3. **Ritual over gamification.** The daily loop feels like a rehearsal ritual — streaks and scores are quiet instruments, not confetti.
4. **Motion conveys state.** Score reveals, ring fills, and card swipes carry meaning; nothing animates idly. Earned-state flourishes (the XP sheen, the streak shimmer, the recording pulse) fire on state — a gain, an active recording — never on a loop for its own sake.
5. **German is a first language.** Every string, prompt, filler-word list, and coaching template is authored per-language, not machine-translated.

## Progress & Feedback Surfaces (2026-08 overhaul)

- The Progress screen's speaking profile is an eight-axis radar (current session vs a
  dashed ghost of the previous one) with a tap-to-reveal per-metric panel; it replaced the
  eight-bar STATS list and the separate Focus Point card.
- Every score-driven colour derives from one band function (`lib/scoreColor.ts`); letter
  grades from one scale (`lib/grade.ts`) whose edges are the coach's own rubric — below 50 needs work (D/F), 50–69 developing (C), 70–84 solid (B), 85–94 compelling (A), 95+ exceptional (A+) — so a grade never contradicts the word the coach uses.
- AI feedback generation shows cycling coach phrases with a hard 45-second ceiling; past
  it, a retry card appears ("That took too long. Try again?"). A missing session shows a
  recovery card instead of loading forever.

## Accessibility & Inclusion

WCAG AA minimum: body text ≥4.5:1 on all surfaces, full keyboard operability, visible focus rings, `prefers-reduced-motion` alternatives for every animation (crossfade or instant). Microphone and speech-recognition permission states handled explicitly with recovery paths. Works offline as a PWA shell; recording requires the mic but browsing content does not.

The contrast claim is enforced, not asserted: `tests/styles/contrast.test.ts` computes every text role against every surface and fails below 4.5:1. It exists because this section previously claimed the palette had been "verified against the dark palette" when it had not — three roles were shipping between 2.24:1 and 4.37:1. Two things made that easy to miss, and both are worth knowing before touching colour:

- **The class name and the token name disagree.** Tailwind's `text-muted` resolves to `--text-secondary` (gold, comfortably passing), while `text-faint` resolves to `--text-muted` (the role that was failing). Auditing "muted" checks the wrong colour.
- **Text and structure need different bars.** The wine and bronze ramp steps are correct for hairlines, icon strokes and chart bars at 3:1. Type needs 4.5:1, so the text roles (`--text-muted`, `--text-tertiary`, `--text-negative`) point at lighter ramp steps while `--border-emphasis` and `--score-weak` keep the darker originals. Lightening the shared ramp instead would wash out the structure the design depends on.
