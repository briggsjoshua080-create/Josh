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
