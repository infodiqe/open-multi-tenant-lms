# Rules for AI coding agents

These rules apply to any AI agent working in this repository (Claude Code, Cursor, Copilot,
Codex and others). They add to [CONTRIBUTING.md](CONTRIBUTING.md), which every change must
also follow. When the two disagree, CONTRIBUTING.md wins.

## Before you start a task

1. Read [docs/roadmap/progress.md](docs/roadmap/progress.md) to see what is done, in review and
   in progress.
2. Find the ticket in [docs/roadmap/phase-0-backlog.md](docs/roadmap/phase-0-backlog.md) (or
   the launch plan) and the finding it closes in
   [docs/roadmap/findings.md](docs/roadmap/findings.md). Work to the ticket's acceptance
   criteria.
3. Branch from `main` (or from the branch your work depends on, and say so in the PR):
   `fix/<ticket>-<slug>`, `feat/<ticket>-<slug>`, `ci/<ticket>-<slug>`, `docs/<slug>`.
   One ticket per branch.

## While you work

- Keep the change to the ticket. Record anything else you find as a new finding (next free
  `F-` number) instead of fixing it in passing.
- Write a test that fails without the fix whenever the change is testable.
- Never print, log, commit or send secrets. That includes `deploy/compose/.env`
  (`MTLMS_DEMO_PASSWORD` and the generated keys), tenant gateway credentials and tokens.
- Do not push, open pull requests, merge, or change shared infrastructure without the
  person's approval.

## Before you call a task done

Run the checks in CONTRIBUTING.md that apply to what you changed, at least:

```bash
pnpm lint && pnpm typecheck && pnpm test
pnpm build                     # when an app or package build could change
make test-integration          # API, database, jobs, provider, billing or mail code
make e2e                       # app flows (needs make up && make demo)
make sanitize
```

Report results as they are. If a check was skipped or failed, say so.

## Keep the progress log current (required)

Every task that changes code or docs updates the roadmap in the same branch:

1. **[progress.md](docs/roadmap/progress.md):** add or update the ticket's row: status, branch,
   date, and one line on how it was verified. Statuses: `In progress`, `Done, not merged`,
   `Merged`, `Blocked (reason)`.
2. **[findings.md](docs/roadmap/findings.md):** set the finding's status (`Fixed in <branch>,
   not merged`, then `Fixed (PR #n)` after merge). Add new findings you discovered.
3. **[phase-0-backlog.md](docs/roadmap/phase-0-backlog.md):** mark the ticket done with its
   branch; add a ticket for any new finding that needs work.
4. **Other docs:** update `docs/` and the configuration reference for any behaviour or config
   change (CONTRIBUTING.md).

If the roadmap lives on another branch that is not merged yet, update it there and say so in
your summary.

## Repository facts agents get wrong

- Next.js apps (`web`, `admin`, `console`) keep routes in `src/app`, so middleware must be
  `src/middleware.ts`. A file at the app root is silently ignored (F-33).
- The apps run Next.js 15 and React 19: `headers()`, `cookies()`, `params` and
  `searchParams` are async.
- pnpm comes from corepack (`corepack pnpm ...`) when it is not on `PATH`.
- Storefront URLs need a tenant host, such as `http://northwind.lvh.me:3620`. Bare
  `localhost:3620` has no tenant.
- Use dated, absolute dates in docs (for example 24 Dec 2026), never "today" or "last week".
