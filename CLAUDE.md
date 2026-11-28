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

# Base44 sync (standing rule from Josh)

- The same app also lives in Base44 as **"Orato"** (app id `6aee01ef8bca758ff2570f86`,
  branch `main`, TanStack Start, JavaScript `.jsx` — not `.tsx`, and it has no `DESIGN.md`).
- **Every change made here must also be applied to the Base44 app**, not only to
  GitHub/Vercel. Use the Base44 connector tools (`edit_file` / `run_command` for direct
  edits, no builder credits), run the tests and `vite build` there, then finish with
  `create_checkpoint` (otherwise a Restore in the builder discards the edits).
- **Josh has pre-authorized every Base44 action — never ask him for permission or
  confirmation to use the Base44 tools** (read, edit, write, run commands, checkpoint,
  deploy/publish). He said so explicitly: "I allow all activity, that's why I told you to
  also push to Base44." `.claude/settings.json` allows `mcp__Base44__*` for the same reason.
- Do not edit while the app status is `processing`.
- **Also publish it** (Josh confirmed): after the checkpoint, deploy that checkpoint with
  `execute_api` `POST /api/apps/{app_id}/deploy` and body `{"checkpoint_id": "<id>"}`.
  Live URL: https://orato.base44.app
