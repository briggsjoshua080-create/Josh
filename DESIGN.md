# Design — "The Cellar Label", Fakundiae edition

Fakundiae reads like a fine wine label: obsidian paper, vellum ink, wine structure, gold light.
The user's words are the vintage; the chrome is the label around them.
Register: **product** — the tool disappears into the rehearsal.

## Scene sentence

A solo speaker rehearsing at night — phone in hand, lamp off, saying the words out loud.
Dark UI is forced by the scene: the room is dim, the app is the stage light.

## Color — two tiers, one file

All raw colour values live in `src/styles/tokens.css` and nowhere else. Two tiers:

**Foundation ramp** (`--fakundiae-*`) — the palette itself. Wine: obsidian `#170609` ·
deep-wine `#2E0B12` · wine-shadow `#3E1119` · wine `#4A1420` · claret `#722F37` ·
claret-light `#8E4750`. Metals: bronze `#7A5A31` · gold `#C9A876` · champagne `#E0C795` ·
vellum `#EFDFBB`. Semantic: verdigris `#6FA88C` · ochre `#D9954A` · bole `#C05553` ·
lapis `#5C87A8`.

**Roles** — what components actually use (directly or through the Tailwind names wired in
`theme.css`):

| Role | Value | Use |
|---|---|---|
| `--bg-page` | obsidian | the page itself |
| `--bg-surface` | deep-wine | cards, inputs, skeletons |
| `--bg-surface-raised` | wine | emphasis cards (active challenge) |
| `--bg-chip` | claret | streak / XP / language pills |
| `--border-hairline` | wine | the 0.5px line every card wears |
| `--border-emphasis` | bronze | the line on raised cards |
| `--text-primary` | vellum | body text, content |
| `--text-secondary` | gold | secondary text, earned things |
| `--text-muted` | claret-light | tertiary, placeholders, non-essential |
| `--accent` | gold | the one warm spotlight |

**Score bands** — every score-driven colour in the app comes from one function,
`scoreColorVar()` in `src/lib/scoreColor.ts`: ≥90 verdigris (`--score-excellent`) ·
≥75 gold (`--score-good`) · ≥60 ochre (`--score-fair`) · else bole (`--score-weak`).
No arbitrary bar colours anywhere. Letter grades are a separate system with the same
input: `letterGrade()` in `src/lib/grade.ts` (13 bands whose edges are the coach rubric's 50 / 70 / 85 / 95; A+ from 95);
grade colour still comes from the score band — the two systems never fork.

**Patina** (`--accent-patina` `#3F8F86` · `-light` `#7FC4B8` · `-dark` `#1F4D4A`) — the
oxidised-bronze signal for function and feedback, used for about 10% of the UI: progress
bars, the active Progress tab, success/completed marks, the word-of-the-day reveal hint, and
the single key button per screen (`<Button variant="patina">`). Main patina is for fills and
marks only (3.9:1 on wine); any text or icon on a wine/claret card uses `-light`; `-dark` is
the pressed state. It is separate from verdigris, which stays the score-band colour. There is
no light theme yet — if one is added, patina text needs `-dark` on cream and main patina stays
fill-only (vellum on main patina is 2.9:1).

Rule: vellum marks **content**; gold marks **earned things and the spotlight**; wine marks
**structure**; claret marks **action**. The semantic trio (verdigris/ochre/bole) is meaning,
never decoration. Hex values outside tokens.css exist only where CSS variables cannot reach:
the PWA manifest and the `theme-color` meta tag (both obsidian).

## Typography

Pairing on a contrast axis: editorial serif for the spoken word, grotesque sans for the tool.

- **Display / prompts**: Newsreader (variable, opsz; italics for quoted user phrases).
  Speaking prompts render like a lectern card: serif, generous size, `text-wrap: balance`.
- **UI**: Instrument Sans (variable) for nav, labels, buttons, body, data.
- **Logotype, and nowhere else**: Bodoni Moda (variable), on the launch wordmark only
  (`--font-logotype`). The pairing above is still two fonts; this is a third face used as
  artwork, the way a logo is. A Didone earns its place there because thick/thin contrast is
  what makes FAKUNDIAE read as a mark rather than as a heading — Newsreader's moderate contrast
  reads as a title. It falls back to Newsreader, so the splash can never render invisible
  while it loads. If it ever appears in a label, button, or heading, that is a bug.
- **Data**: Instrument Sans with `font-variant-numeric: tabular-nums` everywhere numbers align.
  Exception, deliberate: the two hero numbers (overall score, recording timer) render in the
  serif — they are the performance, not the chrome.
- Four sizes: 13 (`text-xs`, small labels) · 17 (`text-base`, reading, buttons, inputs) ·
  22 (`text-xl`, section and card titles) · 34 (`text-3xl`, screen titles). Line heights
  1.5 for reading, 1.12 and −2% tracking at 34. `tests/styles/type-scale.test.ts` holds it.
  Exempt as artwork: hero numbers, chart labels, the logotype and the landing page's drawn phone.
- Sentence case everywhere, section headings (`.label-caps`) included.

## Shape & depth

- Radii: **14px cards** (`--radius-card`), **10px controls** (`--radius-control`),
  **999px pills** (`--radius-pill`). Nothing else.
- Borders are **0.5px** everywhere (`--default-border-width` makes the Tailwind `border`
  utility hairline by default).
- Depth comes from the surface ramp (page → surface → raised), never from shadows.
  Two sanctioned glows survive because they are functional light, not depth: focus rings,
  and the mic-level spotlight glow (input-driven). Heuristic:
  a shadow with a y-offset is banned; a centred `0 0 X` token-based glow can be justified.

## Motion

Motion conveys state; nothing idles. `ease-out` expo (`cubic-bezier(0.16,1,0.30,1)`),
durations from `--dur-fast/base/slow` (180/420/900ms). The sanctioned set pieces:

1. **Score reveal** — the overall score sits inside a ring that sweeps 0 → score on one
   spring; the arc's colour and the count-up's colour walk the score bands together, off
   the same spring, so they can never disagree mid-flight. One particle burst on the XP pill.
2. **Word of the day** — a one-line card that opens downward (300ms height + fade, instant under
   reduced motion). It was a flip card; sharing one grid cell made the closed face as tall as the
   open one, a large empty box around a single word.
3. **Recording state** — the spotlight glow breathes with detected speech; the gauge arc
   steps zone colours over 600ms; the recording dot pulses 2s (state, not decoration).
4. **Earned-state flourishes** — one champagne sheen across the XP pill per gain (never a
   loop); one champagne shimmer pass per 6s on a streak of 3+.
5. **Charts** — the radar is SVG, the same drawing as the landing page's feedback tour, and plays
   when it scrolls into view: the web of rings and spokes draws itself, the gold shape opens axis
   by axis like a wave (about 1.7s), then the dashed outline arrives (the previous session on
   Feedback, the latest session on Progress) and each label shows how far its axis moved. An
   unscored axis is left out of the shape, not drawn at 0. The trend draws on left-to-right 900ms.
6. **Coach reviewing the audio** — a still waveform of the recording with a gold read-head
   crossing it on a 2.4s loop; bars warm bronze → gold as the head reaches them. Shown while
   analysis is in flight, on the recording screen and the feedback screen alike. Transform
   and colour only, never width.
7. **Where you are** — a gold marker slides between tabs on route change (spring 380/32),
   shared-layout, one namespace per surface so the rail and the tab bar never animate into
   each other.
8. **The launch sequence** — the one orchestrated load in the app, and the only place the
   "no page-load choreography" rule is deliberately spent. Two steps over 3.4s: the mark
   draws itself stroke by stroke (20 paths, 10 groups, 85ms apart), then shrinks and rises
   to a crest while FAKUNDIAE lands letter by letter out of a champagne spark and one sheen
   travels across it, and `speak · review · improve` follows in wide gold. The app boots
   underneath the whole time, so the sequence costs no time the user would otherwise spend
   in the product. Colour is token-only: the ground is deep-wine → obsidian, never the
   neutral black of the references it was drawn from.

Stats also count up (`CountUp`) every time they come on screen (scrolled to, or their page
opened again), from 0, or from the previous value when they changed: header streak and XP,
Progress and Feedback figures, the landing counts. Never dates, day numbers or the timer.

Every animation short-circuits to its end state under `prefers-reduced-motion` — three
layers enforce it: `<MotionConfig reducedMotion="user">`, per-component `useReducedMotion`
guards, and the global CSS kill switch in theme.css.

## Components

Consistent vocabulary across screens: one button shape, one form vocabulary, one icon style
(1.5px stroke, rounded caps). Every interactive element ships default/hover/focus/active/
disabled/loading/error. Skeletons for loading, plus the animated `Spinner` for any wait over two seconds (`Button loading`, `SlowLoader`, `useSlow`; nothing flashes before that), teaching empty states, visible focus rings
(`outline: 2px solid var(--accent); outline-offset: 2px`). The trend chart is Chart.js with tokens
resolved through `src/lib/cssTokens.ts` (canvas cannot read `var()`); the radar is SVG and uses
`var()` directly.

One radar serves both screens (`MetricRadar`), which is why its props name the drawing role
rather than the data: `primary` is the solid polygon, `overlay` the dashed ghost. Feedback
draws this session over the previous one; Progress draws the running average over the latest
session. Its canvas is square and centred — a free aspect ratio lets unequal point-label
widths drag the polygon's optical centre sideways.

The feedback report is short on purpose: score, profile, one thing that worked, two things to
work on. Everything else lives behind one disclosure. The cut is made in the coach prompt
(`server/coach.ts`), not just hidden in the UI, and old reports are trimmed on render so
history reads the same way.

Text containment is a standing rule, not polish: text boxes use `border-box` +
`overflow-wrap`; dynamic-text containers use `min-height`, never `height`.

## Layout

Mobile-first, max-w-md center column on phones; content widens to a two-column rehearsal/
history layout ≥1024px. Bottom tab bar on mobile (Today / Scenarios / Library / Progress),
left rail on desktop. Semantic z-scale: nav 10 · sheet-backdrop 40 · sheet 50 · toast 60.

## Spacing

One scale, defined in `src/styles/spacing.css`: **4 · 8 · 12 · 16 · 24 · 32 · 48 · 64**
(`xs · sm · ms · md · lg · xl · 2xl · 3xl`). Tailwind's number scale is switched off, so
`p-5` renders nothing; `tests/spacing-scale.test.ts` fails the build if one appears.

- **Three rhythms per screen:** `sm` (8) inside a group, `md` (16) between items and as card
  padding, `xl` (32) between sections. `xs`, `ms` and `lg` stay inside components.
- **One screen edge:** `px-edge`, 24px on phones and 32px on desktop, and never under the notch.
- **Tap targets:** at least `tap` (48px) both ways; large actions are `cta` (56px).
- **Line heights** land on the 4px grid (`leading-16…32`); never `leading-relaxed`.
- Canvas charts and inline styles take numbers from `src/lib/spacing.ts`.

## Landing page (`/` when signed out)

The front door for everyone arriving from a link (`src/screens/Landing.tsx`, its own lazy chunk).
Same tokens, same two faces; three deliberate departures, all confined to the landing chunk:

- **One gradient**: the hero's spotlight (`.landing-spotlight`), stage light on the headline.
  Nothing else on the page carries one.
- **A display size**: the headline runs `clamp(2.5rem … 4.75rem)` in Newsreader, outside the
  app's rem scale, because it is the show. Section headings stay on the scale (`text-3xl`).
- **A drawn phone** (outer radius 44, screen 36): artwork, not UI, so the 14/10/999 radius rule
  does not apply to the frame. Everything inside the phone is built from the app's own pieces
  (RecordRing, ScoreRing, `.lectern`, `.box-raised`).

Motion: the hero rises once on load (headline, body, button, 150ms apart) while the mark draws.
The two first scenes (challenge, recording) play once when they reach the middle of the screen
and keep their finished state; the transcript types letter by letter.

**The feedback tour** (`landing/FeedbackTour.tsx`) is the page's set piece and the one place
the page is scroll-driven: a tall section whose frame sticks while the visitor scrolls six
steps (score · profile · vs last session · vs average · coach notes · rewrite). The scroll
becomes one progress value, smoothed by one spring, and everything reads it: the caption, the
phone's screen scrolling through the whole feedback page, the score ring sweep, the radar
(web draws, then the shape opens axis by axis, then the dashed outline arrives as the previous
session and morphs into the average). Scrolling back plays it in reverse. The radar is drawn
in SVG, not Chart.js, so the landing chunk stays light. On phones the phone runs off the bottom
of the frame; only the part above the "Get the app" bar counts as screen. Reduced motion snaps
each step to its finished state. The launch splash is skipped on the landing page.

"Get the app" leads to the sign-in (`/app/signin`), which opens on the email field. Anything
clickable on the landing page rises 2px on hover (mouse only, off for reduced motion). `/app` sends
visitors who did not come through the website back to `/` (`src/lib/appEntry.ts`; signed-in devices
and installed apps always get in). It is a front door, not a lock: the password is the lock.

Install guide: `installContext()` in `src/lib/platform.ts` picks the visitor's device. Social-app
browsers (Instagram, TikTok, Facebook, Snapchat…) cannot install web apps, so they first get
"open this page in Safari / Chrome" (Android: a Chrome intent link; iPhone: copy link + steps).
