# Design Rule Book

A reusable guide for building any app with the same principles and quality as Fakundiae.
It contains **principles, not specifics**: no brand colours, no screen names. Copy it into a
new project, then fill in the "Per-app decisions" at the bottom (§ 14) and nothing else changes.

Companions: `docs/UNSLOP_CHECKLIST.md` (the 50-point final check).

---

## 0. The core idea

> **Decide once, apply everywhere.** Quality comes from a small set of fixed choices
> (one scale, one palette, one button, one icon style) that every screen obeys, not from
> making each screen look good on its own.

Five rules sit above all others:

1. **Fewer, fixed choices.** Few colours, few sizes, few radii, few spacing values. Every new
   value is a bug until proven necessary.
2. **Tokens, not values.** Colours, spacing, radii and timings live in one file. Components
   reference names, never raw numbers.
3. **Content is the hero.** The user's words, data or task are the show. Chrome recedes.
4. **Motion conveys state.** If it moves, it tells the user something. Nothing idles.
5. **Enforce it with tests.** A rule that is only written down will be broken. Make the build
   fail instead (see § 12).

---

## 1. Start with the product, not the pixels

Write these four things before designing anything. They decide every later choice.

| Item | One sentence | Example shape |
|---|---|---|
| **Register** | Is it a *product* (tool disappears into the task) or a *brand* (design is the point)? | "Product" |
| **Scene** | Who uses it, where, in what light, with what in hand? | "Solo user, phone, dim room" |
| **Personality** | Three words. Everything must fit all three. | "stage, craft, candor" |
| **Anti-references** | What it must *not* look or feel like. | "Purple AI gradients, mascot cheer" |

Rule: the scene forces decisions. (Dark room → dark UI. One hand on a phone → bottom nav and
big tap targets.) Don't pick a theme because it is fashionable.

---

## 2. Colour

### 2.1 Two tiers, one file

- **Tier 1, foundation ramp:** the raw palette (named, not numbered: "obsidian", "gold").
- **Tier 2, roles:** what components use (`bg-page`, `bg-surface`, `text-primary`, `accent`).

Components only ever use **roles**. Raw hex values live in exactly one file. The only
allowed exceptions are places CSS variables cannot reach (PWA manifest, `theme-color` meta).

### 2.2 The palette budget

- **One accent colour.** Used sparingly, it is the spotlight. If everything is highlighted,
  nothing is.
- **A neutral ramp of 3–4 surfaces:** page → surface → raised. Depth comes from these steps.
- **A semantic trio** (good / caution / bad) used for *meaning only*, never decoration.
- Optionally **one functional colour** (~10% of the UI) for progress, success and the single
  key button per screen.

### 2.3 Role vocabulary (every app needs these)

`bg-page` · `bg-surface` · `bg-surface-raised` · `bg-chip` · `border-hairline` ·
`border-emphasis` · `text-primary` · `text-secondary` · `text-muted` · `accent`

Give each colour a one-line job ("primary text marks content; accent marks earned things;
surface marks structure; action colour marks what you can press"). Write it down.

### 2.4 Score / status colour comes from one function

Any colour derived from data (scores, health, progress) comes from **one function** with
fixed thresholds. No arbitrary bar colours. Letter grades or labels use the same input, so
the two systems can never disagree.

### 2.5 Contrast is a hard rule

- Body text ≥ **4.5:1** on every surface it can appear on. Large text and UI strokes ≥ 3:1.
- **Text and structure need different bars.** A colour that is fine for a hairline (3:1) can
  fail as text (4.5:1). Use lighter ramp steps for text roles, darker for borders.
- Beware **name mismatches**: if the class `text-muted` points at a different token than the
  token called `muted`, you will audit the wrong colour. Keep class names and token names aligned.
- Fix contrast **before** adding more colours.
- Test it: compute every text role against every surface and fail the build below 4.5:1.

### 2.6 Light and dark

Decide up front. If there is only one theme, say so in the doc. When a second is added, text
variants of the accent usually need a darker step on light backgrounds; fills stay as they are.

### 2.7 Gradients and effects

- At most **one gradient** in the whole app (e.g. a hero spotlight). Never as decoration on cards or buttons.
- No glassmorphism, no purple-to-blue "AI" gradients.

---

## 3. Typography

- **Two typefaces, on a contrast axis:** one expressive face for the user's content or
  headlines (serif, display), one neutral face for the tool (UI sans). A third face is allowed
  only as artwork (a logotype), never in labels, buttons or headings.
- **Fixed size scale, ratio ≈ 1.2:** e.g. 12 / 14 / 16 / 18 / 22 / 28 / 36 px. Use **fewer
  sizes** than you think you need. Don't invent sizes per screen.
- **Few weights:** 2–3 (regular, medium, bold). Hierarchy comes from size, colour and spacing first.
- **Line heights on the spacing grid** (multiples of 4). Never use "relaxed" auto values that
  produce 30.8px.
- **Numbers:** `font-variant-numeric: tabular-nums` wherever numbers align (tables, timers,
  scores, lists). Hero numbers may use the display face.
- **Case:** sentence case for buttons and labels. One section-heading style (small, uppercase,
  wide-tracked) used for *every* section header, nothing else.
- **Measure:** paragraphs max ~60–75 characters wide.
- **Wrapping:** `text-wrap: balance` on headlines; fix awkward breaks by hand.
- **Mono fonts** only for code.
- **No random italics.** Italics only for quotes or genuine emphasis with a reason.

---

## 4. Copy (writing is part of design)

- **Cut any label or sentence the screen works without.** Short beats clear-but-long.
- Headlines must *say something* ("You paused less than last time"), not name a section ("Overview").
- Replace all placeholder text with real copy before you call a screen done. Use real data, not fake metrics or fake badges.
- **Error messages say what went wrong and what to do next.** Never "Something went wrong."
- **Empty states teach**: say what will appear here and give the action that fills it.
- Voice: one personality, no exclamation-mark enthusiasm, no vague advice.
- **Multi-language:** every string is authored natively per language (not machine-translated,
  no English loanwords where a native word exists). Plan for German-length text (+20–35%):
  that is where layouts break. Review every screen in the longest language.

---

## 5. Spacing and layout

### 5.1 One scale

**4 · 8 · 12 · 16 · 24 · 32 · 48 · 64** (named `xs · sm · ms · md · lg · xl · 2xl · 3xl`).
Switch off the framework's open-ended number scale so off-scale values cannot be written
(and test for it). Line heights and element sizes are multiples of 4 / 8.

### 5.2 Three rhythms per screen

| Rhythm | Size | Used for |
|---|---|---|
| Inside a group | 8 | label → content, title → subtitle |
| Between items | 16 | cards in a stack, list rows, card padding |
| Between sections | 32 | section → section |

The small, medium and large rhythms must be *visibly different*; that is how grouping reads
at a glance. The other steps live inside components (icon ↔ label, button padding).

### 5.3 Layout rules

- **One screen-edge margin** on every screen (16 on phones, 32 on desktop), and never under
  the notch (respect safe-area insets).
- **Group with space, not boxes.** Don't wrap everything in cards. Don't add dividers unless
  the space really isn't enough.
- **Not everything centred.** Left-align reading content; centre only what is truly standalone.
- **Give sections room.** Whitespace is a feature.
- **Consistent padding** inside every component of the same kind.
- **Align by eye as well as by pixel** (icons, optical centres, numbers right-aligned in tables).
- **Mobile first.** Single column ~max 448px on phones; widen to two columns ≥ 1024px.
- **Navigation:** bottom tab bar on mobile, left rail on desktop. Max ~4–5 destinations.
  Never hide a key feature in a menu.
- **Semantic z-index scale:** nav 10 · sheet backdrop 40 · sheet 50 · toast 60. No random numbers.

### 5.4 Tap targets

- Minimum **48px** both ways (iOS 44pt / Android 48dp). Large primary actions **56px**.
- All buttons in one row/context have the same height.

---

## 6. Shape and depth

- **Three radii only:** cards (14), controls (10), pills (999). Nothing else.
- **Inner radius < outer radius** (nested corners are concentric).
- **Don't round everything to 20px.** Radius tells you the element's kind.
- **One border width** everywhere (a hairline, 0.5–1px), set as the default.
- **Depth from surface steps** (page → surface → raised), not from shadows.
  - Banned: shadows with a y-offset.
  - Allowed: focus rings and input-driven glows (they are functional light, not decoration).

---

## 7. Components

### 7.1 One vocabulary

- **One button shape**, a small set of variants (primary / secondary / ghost), exactly **one key
  button per screen**.
- **One form vocabulary** (inputs, selects, toggles look and behave alike).
- **One icon style** (same stroke width, same caps, same sizes). Fix inconsistent icon sizes.
- Pick **one design system / component library** and stay in it.
- Clickable things must **look** clickable; non-clickable things must not.

### 7.2 States: every interactive element ships all of these

default · hover · focus · active/pressed · disabled · loading · error

- **Focus ring:** always visible, 2px outline in the accent, 2px offset.
- **Hover:** mouse only (never on touch). Subtle: e.g. rise 2px or lighten a step. Not scale-everything.

### 7.3 Loading, empty and error

- **Skeletons** for content that is loading.
- **A spinner only for waits over ~2 seconds.** Nothing flashes before that.
- **A hard ceiling** on long waits (e.g. 45 s) with a visible retry card. Never load forever.
- **Empty states** are useful (what goes here, how to fill it).
- **Errors** explain and offer a recovery path (retry, settings link, alternative).

### 7.4 Text containment (standing rule)

- `box-sizing: border-box` and `overflow-wrap` on text boxes.
- Dynamic-text containers use `min-height`, **never** `height`.
- Test with the longest language and the longest realistic string.

### 7.5 Charts

- Pick one rendering approach per kind and tokenise it. Canvas charts can't read CSS
  variables, so resolve tokens through a helper.
- Draw unscored/missing data as *absent*, not as zero.
- Charts animate in once, when they scroll into view.

---

## 8. Motion

- **Motion conveys state, nothing idles.** Allowed: state change, reveal of a result, earned
  reward, "where you are" indicators, loading progress.
- **One easing curve** (ease-out expo `cubic-bezier(0.16, 1, 0.3, 1)`) and **three durations**:
  fast 180ms · base 420ms · slow 900ms.
- **Earned-state flourishes fire on events**, once (a gain, a streak), never on a loop for its own sake.
- **One orchestrated moment** at most (e.g. a launch sequence). Everywhere else: no page-load
  choreography, no uniform fade-ins.
- **Transform and opacity only** for animation; never animate width/height of layout.
- **Reduced motion is mandatory.** Every animation must reach its end state instantly under
  `prefers-reduced-motion`. Enforce in three layers: a global provider, per-component guards,
  and a global CSS kill switch.

---

## 9. Functionality and UX principles

- **Navigation stupidly simple.** A user always knows where they are and how to go back.
- **One primary action per screen**, visually obvious.
- **Short reports, details on demand.** Show the 3–5 things that matter; everything else
  behind one disclosure. Do the cut at the source (data/prompt), not only in the UI.
- **Deterministic where possible.** Numbers that can be computed on-device should be; don't
  let an AI model "judge" what a formula can measure. Be transparent how scores are made.
- **Specific over generic.** Feedback quotes the user's own content and gives exact counts.
- **Ritual over gamification.** Streaks, XP and scores are quiet instruments, not confetti.
  Show each number **once** per screen (e.g. streak/XP live in the header only).
- **Permissions handled explicitly:** every permission (mic, camera, notifications) has a
  not-asked / granted / denied state with a recovery path.
- **Offline / PWA:** browsing works offline where it can; features needing hardware say so.
- **Privacy by default:** keep data on the device unless sending it is the feature; say so plainly.
- **Don't build what doesn't improve usability.** Delete decoration, fake badges, giant
  heroes, identical section blocks, generic AI illustrations.

---

## 10. Accessibility (baseline, not extra)

- WCAG AA minimum (contrast § 2.5).
- Full keyboard operability; visible focus rings.
- Reduced-motion alternatives for every animation.
- Tap targets ≥ 48px.
- Semantic HTML, labelled controls, meaningful alt text; colour is never the only signal.
- Permission and error states always give a next step.

---

## 11. Marketing / landing pages (when the app has a front door)

- Same tokens and fonts as the app. Departures are few, deliberate and confined to that page
  (e.g. a bigger display headline, one gradient spotlight, a drawn phone as artwork).
- **Show the real product**: real screenshots / the app's own components, not stock art.
- **Make the main feature the biggest thing on the page.**
- One scroll-driven set piece at most. Reduced motion snaps to finished states.
- The call to action leads straight to the first useful step (sign-in opens on the email field).
- Detect the visitor's device for install instructions; handle in-app browsers that can't install.

---

## 12. Make the rules enforceable

| Rule | Enforcement |
|---|---|
| Spacing scale only | Disable the open scale in the framework + a test that fails on off-scale classes |
| Contrast ≥ 4.5:1 | A test that computes every text role against every surface |
| Colours only from tokens | One tokens file; lint/grep test for hex values outside it |
| Reduced motion | Global provider + CSS kill switch + review checklist |
| Build, tests, lint green | Required before every merge |
| Translations complete | A test that every string key exists in every language |

If a rule can't be tested, put it in the **Definition of Done** (§ 13).

---

## 13. Definition of Done (use for every new or changed UI)

1. Uses only existing tokens (colour, spacing, radius, type, duration). No raw values.
2. All interactive states exist (§ 7.2). Loading, empty and error states exist.
3. One key button per screen; same-height buttons; 48px tap targets.
4. Copy is real, short and native in every language; nothing the screen works without.
5. **Screenshot pass at phone width in every language** (longest language first). Nothing clips, wraps badly or overflows.
6. Contrast checked; keyboard path works; focus visible; reduced motion handled.
7. No number shown twice on one screen; one section-heading style.
8. Walk the Unslop checklist (`docs/UNSLOP_CHECKLIST.md`).
9. Build, tests and lint are green.

---

## 14. Per-app decisions (fill this in for each new app)

Everything above stays the same. These are the only things that change per app:

```
App name:
Register (product / brand):
Scene sentence:
Personality (3 words):
Anti-references:

Colours
  Foundation ramp (named):
  Accent (the one spotlight):
  Semantic trio (good / caution / bad):
  Functional colour (optional):
  Light / dark / both:

Typography
  Expressive face (content/headlines):
  UI face:
  Logotype face (artwork only, optional):

Shape
  Radii (card / control / pill):
  Border width:

Layout
  Max content width:
  Nav destinations (4-5):
  Breakpoint for two columns:

Languages (and who reviews native copy):
Score / status bands (thresholds + colours):
Sanctioned motion set pieces (max ~8, each with a reason):
Hard rules unique to this app:
```

---

## 15. Quick reference card

- **Spacing:** 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 · rhythms 8 / 16 / 32 · edge 16 → 32
- **Tap:** 48 min, 56 for primary actions
- **Radii:** 14 / 10 / 999 (inner < outer) · border 0.5px
- **Type:** 2 faces (+ logotype), ~7 sizes, ratio 1.2, 2-3 weights, tabular numbers
- **Contrast:** 4.5:1 text · 3:1 strokes
- **Motion:** 180 / 420 / 900ms · one easing · state only · reduced-motion always
- **Depth:** surface steps, no y-offset shadows · max one gradient
- **Per screen:** one key button · one heading style · no duplicate numbers
- **Always:** real copy · all states · phone screenshots in every language
