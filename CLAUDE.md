# Working agreement

- Vercel deploys **Production** from the `main` branch. Any other branch only
  produces a separate Preview URL that Josh has to open manually.
- **Josh has pre-authorized all Vercel actions** (deployments, logs, project and
  environment settings, aliases, rollbacks — the whole `mcp__Vercel__*` toolset): do not ask
  him for permission to use them. `.claude/settings.json` allows them for the same reason.
  Only purchases (e.g. buying a domain) and deleting a project are things to mention first,
  because they spend money or cannot be undone — and he has not asked for either.
- Josh does not want to manually merge or deploy anything. Once a fix or
  change has been made, verified (build + tests pass), and committed, **merge
  it into `main` and push `main` directly** (or open a PR and merge it
  yourself) so Vercel's production deployment updates automatically — do not
  leave finished work stranded on a feature/working branch waiting for a
  manual merge.
- Only skip the direct-to-main push if Josh explicitly asks for a PR-only
  workflow for a specific change, or if the change is large/risky enough that
  a manual review makes sense — say so and ask first in that case.

# Base44 (standing rule from Josh)

- **Do not use Base44 any more.** Josh said so explicitly ("dont use base 44 again").
  Do not call any `mcp__Base44__*` tool, do not mirror changes to the "Orato" app,
  and do not deploy or checkpoint there. This replaces the earlier rule that every
  change had to be synced to Base44.
- GitHub + Vercel (`main` → Production) is the only place changes go.

# Design checklist (standing rule from Josh)

Josh asked that this list be applied **every time anything new is created or changed
in the UI**: new screens, components, copy, states. The full list, word for word, is in
`docs/UNSLOP_CHECKLIST.md`; read it before starting UI work. Check the work against it before
calling it done, and include a screenshot pass at phone width in **both English and
German** (German labels run 20–35% longer; that is where layouts break).

**Typography & copy** — every word intentional; cut labels no one reads; no random
italics; mono fonts only for code; headlines that say something; no awkward headline
breaks; secondary text visibly secondary; few font sizes; readable paragraph width
(`max-w-prose`); few font weights; real copy, never placeholder text.

**Colour & visual style** — no generic AI aesthetic; one accent colour; dark enough,
readable text; no gradients everywhere; no shadows without a purpose; don't round
everything to 20px; inner corners smaller than outer; consistent border thickness;
fix contrast before adding colours.

**Layout & spacing** — group with space, not boxes; one spacing scale; don't centre
everything; give sections room; don't wrap everything in cards; consistent padding;
align by eye; right-align/tabular numbers in tables; remove unnecessary dividers.

**Components** — one design system; one icon style and consistent icon sizes; buttons
the same height; buttons obvious; clickable things look clickable (and read-only
things must not look draggable/clickable); consistent hover and focus states.

**Branding & content** — no fake badges; no decoration for its own sake; real
screenshots; the main feature biggest and first; real data, not fake metrics; no
generic AI illustrations; sections should not all look identical; no giant hero
sections.

**Navigation & usability** — navigation stupidly simple; don't hide important
features behind menus; mobile feels intentional; useful empty states; error messages
say what went wrong and what to do.

**Interactions & polish** — loading states; animate only what helps (no scroll
snapping/jacking); delete anything that doesn't improve usability.

Lessons from the audits so far: don't show the same number twice on one screen
(streak/XP live in the header only); one heading style (`.label-caps`) for sections;
German copy is native German (Aufgabe, Übung, Punkte), not English loanwords.
Spacing uses only the named tokens in `src/styles/spacing.css` (see DESIGN.md § Spacing);
keep German copy short: cut any label or sentence the screen works without.
