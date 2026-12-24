# Progress log

What has been done against the [Phase 0 backlog](phase-0-backlog.md) and the
[findings](findings.md). Every task updates this file in its own branch
([AGENTS.md](../../AGENTS.md)).

Statuses: `In progress`, `Done, not merged`, `Merged`, `Blocked (reason)`.

## Phase 0 tickets

| Ticket | Closes | Status | Branch | Date | Verified by |
| --- | --- | --- | --- | --- | --- |
| P0-01 | F-01 | Done, not merged (superseded by P0-06) | `fix/p0-01-nextjs-upgrade` | Dec 2026 | Typecheck, lint, unit tests, builds; bypass header rejected on the local stack |
| P0-02 | F-16 | Done, not merged | `fix/p0-02-internal-key-constant-time` | Dec 2026 | Unit tests; live: wrong key 401, right key accepted |
| P0-03 | F-14 | Done, not merged | `fix/p0-03-tenant-commission-fields` | Dec 2026 | Unit test fails without the fix; live: tenant commission write ignored |
| P0-04 | F-20 | Done, not merged | `ci/p0-04-security-and-image-workflows` | Dec 2026 | actionlint, gitleaks, local image builds. Not yet run on GitHub |
| P0-05 | F-07 | Done, not merged | `fix/p0-05-mandatory-webhook-secret` | Dec 2026 | Unit tests fail without the fix; live: connection without secret rejected |
| P0-06 | F-31, F-01 | Done, not merged | `fix/p0-06-nextjs-15` | 24 Dec 2026 | Typecheck, lint, unit tests, builds; `next` gone from the audit; local stack smoke test |
| P0-07 | F-32 | Done, not merged (zod split to P0-10) | `fix/p0-07-dependency-advisories` | 24 Dec 2026 | Audit: critical 3 to 0, high 42 to 1 (zod). Typecheck, lint, unit tests, builds, integration tests 71/71, library runtime checks |
| P0-08 | F-33 | Done, not merged (in P0-06 branch) | `fix/p0-06-nextjs-15` | 24 Dec 2026 | Builds list `ƒ Middleware`; live redirects checked |
| P0-09 | F-34 | Done, not merged | `fix/p0-09-admin-auth-redirects` | 24 Dec 2026 | Browser test `e2e/tests/05-sign-in-redirects.spec.ts` (4/4) |
| P0-10 | F-32 (zod) | Done, not merged | `fix/p0-10-zod-4` | 24 Dec 2026 | Typecheck, lint, tests (40 tasks); coupon and member forms accept/reject identically under zod 3 and 4; `pnpm audit --prod --audit-level=high` exits 0 (one documented exception: imgly) |
| P0-11 | F-35 | Done, not merged | `fix/p0-11-watch-time-rollup` | 24 Dec 2026 | New integration test fails on old code with the production error; integration suite 72/72; demo durations convert |

Merge order: docs, P0-04, P0-06 (contains P0-01), P0-07, P0-10, P0-11, P0-09, P0-02, P0-03, P0-05. P0-10 and P0-11 are stacked on P0-07 (P0-11 also on P0-10). After P0-07 merges, make the CI audit job blocking at `--audit-level=critical`; raise it to `high` once P0-10 merges (it passes at `high` on that branch).

## Not yet run

- The full `make e2e` suite (only the sign-in tests ran) since the Next.js 15 / React 19
  upgrade.
- The new GitHub workflows (P0-04), because nothing has been pushed.

## Log

- **24 Dec 2026:** P0-06 and P0-08 (Next.js 15.5.31, React 19, middleware compiled). QA
  reported a `/login` and `/dashboard` redirect loop caused by the newly active admin middleware;
  fixed in P0-09 with the open redirect F-34. Added AGENTS.md and this log. Started P0-07.
- **24 Dec 2026 (later):** P0-07 done: every critical and server-side high advisory cleared; `make test-integration` run for the first time on this work (71/71 pass). zod 3 (browser only) split to P0-10.
- **24 Dec 2026 (later still):** P0-10 and P0-11 done. F-35 was wider than logged: every lecture duration is stored as `mm:ss`, so the watch-time rollup failed for any tenant with sessions, not one. Week 1 tickets are all done, none merged.
- **22 Dec 2026:** Found F-31 (Next.js 14 end of life) and F-32 (dependency advisories) while
  doing P0-01; P0-02 to P0-05 done. Found F-33 (middleware never compiled) on the local stack.
- **18 Dec 2026:** Roadmap, findings and sign-off written.
