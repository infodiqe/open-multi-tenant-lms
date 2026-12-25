# Progress log

What has been done against the [Phase 0 backlog](phase-0-backlog.md) and the
[findings](findings.md). Every task updates this file in its own branch
([AGENTS.md](../../AGENTS.md)).

Statuses: `In progress`, `Merged (PR #23)`, `Merged`, `Blocked (reason)`.

## Phase 0 tickets

| Ticket | Closes | Status | Branch | Date | Verified by |
| --- | --- | --- | --- | --- | --- |
| P0-01 | F-01 | Merged (PR #23) (superseded by P0-06) | `fix/p0-01-nextjs-upgrade` | Dec 2026 | Typecheck, lint, unit tests, builds; bypass header rejected on the local stack |
| P0-02 | F-16 | Merged (PR #23) | `fix/p0-02-internal-key-constant-time` | Dec 2026 | Unit tests; live: wrong key 401, right key accepted |
| P0-03 | F-14 | Merged (PR #23) | `fix/p0-03-tenant-commission-fields` | Dec 2026 | Unit test fails without the fix; live: tenant commission write ignored |
| P0-04 | F-20 | Merged (PR #23) | `ci/p0-04-security-and-image-workflows` | Dec 2026 | actionlint, gitleaks, local image builds. Not yet run on GitHub |
| P0-05 | F-07 | Merged (PR #23) | `fix/p0-05-mandatory-webhook-secret` | Dec 2026 | Unit tests fail without the fix; live: connection without secret rejected |
| P0-06 | F-31, F-01 | Merged (PR #23) | `fix/p0-06-nextjs-15` | 24 Dec 2026 | Typecheck, lint, unit tests, builds; `next` gone from the audit; local stack smoke test |
| P0-07 | F-32 | Merged (PR #23) (zod split to P0-10) | `fix/p0-07-dependency-advisories` | 24 Dec 2026 | Audit: critical 3 to 0, high 42 to 1 (zod). Typecheck, lint, unit tests, builds, integration tests 71/71, library runtime checks |
| P0-08 | F-33 | Merged (PR #23) (in P0-06 branch) | `fix/p0-06-nextjs-15` | 24 Dec 2026 | Builds list `ƒ Middleware`; live redirects checked |
| P0-09 | F-34 | Merged (PR #23) | `fix/p0-09-admin-auth-redirects` | 24 Dec 2026 | Browser test `e2e/tests/05-sign-in-redirects.spec.ts` (4/4) |
| P0-10 | F-32 (zod) | Merged (PR #23) | `fix/p0-10-zod-4` | 24 Dec 2026 | Typecheck, lint, tests (40 tasks); coupon and member forms accept/reject identically under zod 3 and 4; `pnpm audit --prod --audit-level=high` exits 0 (one documented exception: imgly) |
| P0-11 | F-35 | Merged (PR #23) | `fix/p0-11-watch-time-rollup` | 24 Dec 2026 | New integration test fails on old code with the production error; integration suite 72/72; demo durations convert |
| P0-12 | F-33 review | Merged (PR #23) | `fix/p0-12-web-middleware-hardening` | 24 Dec 2026 | Strips client `x-tenant-*` headers, 2s lookup timeout, forwards tenant name/status. 4 middleware tests fail on the old code |
| P0-13 | F-32 review | Merged (PR #23) | `fix/p0-13-vendor-xlsx` | 24 Dec 2026 | xlsx tarball vendored (sha512 in lockfile); admin build fixed for clean installs (unzipper S3 import). Full Docker build of all images passes |
| P0-14 | F-32 review | Merged (PR #23) | `ci/p0-14-blocking-audit` | 24 Dec 2026 | Audit job blocking (old step swallowed the exit code); zod 3 guard fails on a planted offender. actionlint clean |
| A-01 | F-03 | Merged (PR #23) | `fix/a-01-otp-codes` | 24 Dec 2026 | 13 integration tests (11 fail on the old code, incl. the parallel-guess race) + unit tests; full integration suite 85/85; typecheck, lint, tests green; live: code emailed, stored as 64-hex HMAC, wrong 400, right 200, replay 400. Admin-api path covered by integration tests only |
| A-02 | F-04, F-11 | Merged (PR #23) | `fix/a-02-tenant-resolution` | 24 Dec 2026 | Integration: Host beats forged header, invalid host ignored, cache bounded (89/89 suite); web middleware tests 8/8 (2 fail on old code); LRU unit tests. Live: forged headers leave sitemap/llms/robots unchanged, API honours real Host. Not signed X-Tenant-Host (see F-04); DB cost of many valid-looking invented hosts is left to the edge |
| A-07 | F-17 | Merged (PR #23) | `fix/a-07-sanitise-tenant-html` | 24 Dec 2026 | Shared sanitiser: 9 tests (56-payload corpus, 4000-case fuzz, parse5 oracle, idempotence); typecheck/lint/tests 42/42, builds 13/13; lint rule fires on a raw sink and passes sanitised/style/script. Live in Chromium with a hostile sidebar widget: no script ran, no on* attributes, evil iframe gone, YouTube iframe sandboxed, entity-encoded javascript: link has no href. e2e 12 passed, 4 skipped. CSP with nonces not done |
| A-06 | F-18 | Merged (PR #23) | `fix/a-06-redis-signin-limits` | 24 Dec 2026 | Redis limiter in all three APIs: 16 new tests (cross-process, parallel exactness, TTL repair, Redis down); typecheck/lint/tests 42/42; full integration 102/102. Live: Redis up 200 on all three, Redis stopped 503 on all three, restarted 200; admin 429 with `Retry-After: 899` at attempt 101 (compose scales limits x10) |
| B-01 | F-08 | Done, not merged | `fix/b-01-outbox-dispatcher` | 25 Dec 2026 | ADR 0009; `outbox_events` (migration 0006) + polling dispatcher with SKIP LOCKED claiming, outbox id as BullMQ job id. Razorpay/Stripe webhooks and the verify-payment fallback write the `order.paid` row in the same transaction as the PAID update. New integration test (crash after commit, before publish) fails on the old code: queue empty while unpublished, then exactly one job and one enrolment after restart. Integration suite 114/114 |
| A-05 | F-09 | Merged (PR #23) | `fix/a-05-require-active-tenant` | 24 Dec 2026 | Six routers guarded; mount-enumeration test (fails on old code) and a suspended-tenant integration test over 6 write routes (fails on old code: 400 instead of 403). typecheck/lint/tests 42/42; integration 103/103. Branched from `fix/a-06-redis-signin-limits`, so the PR stacks on #18 |
| C-01 | F-05 | Merged (PR #23) | `docs/c-01-video-ownership-adr` | 24 Dec 2026 | ADR 0008 written (docs only). Notes that C-04 needs the real EVS upload contract, which this repo does not contain. Stacked on `fix/a-05-require-active-tenant` |
| C-02 | F-05 | Merged (PR #23) | `fix/c-02-tenant-videos` | 24 Dec 2026 | Migration 0005 (`tenant_videos`, unique per EVS video) with backfill to the earliest tenant and a NOTICE for cross-tenant reuse; types regenerated (`db:types:check` clean). Integration test runs the backfill against seeded shared and single-use videos and checks one owner per video. typecheck/lint/tests pass. Stacked on C-01 |
| C-03 | F-05 | Merged (PR #23) | `fix/c-03-video-ownership-checks` | 24 Dec 2026 | Picker, resolve, preview, single/bulk attach, asset-library attach and learner playback check `tenant_videos`; a foreign video answers like a missing one. 7 admin and 1 learner integration tests (6 fail on old code); full integration 113/113; typecheck/lint/tests 42/42. EVS stub gained `GET /v1/videos/:id`. Not run against the live stack. Stacked on C-02 |
| C-04 | F-05 | Blocked (EVS upload contract unknown) | none | 24 Dec 2026 | Neither this repo, its stub nor euron-open-lms contain an EVS upload API, and EVS is a separate project. Building against a guessed contract would be invented. Until it exists, tenants get videos only by backfill or direct seed, so the picker is empty for new tenants. Needed: the EVS upload endpoints (create upload, status or callback) and key scopes, or an operator assignment endpoint as a stopgap |

Merge order: docs, P0-04, P0-06 (contains P0-01), P0-07, P0-10, P0-11, P0-12, P0-13, P0-14, P0-09, P0-02, P0-03, P0-05. A trial merge of all of them (branch `local/phase0-all`) had no conflicts, installed with a frozen lockfile and passed 41/41 typecheck, lint and test tasks. P0-10 and P0-11 are stacked on P0-07 (P0-11 also on P0-10). After P0-07 merges, make the CI audit job blocking at `--audit-level=critical`; raise it to `high` once P0-10 merges (it passes at `high` on that branch).

## Not yet run

- The GitHub workflows now run on every PR and on `main` (PR #23 merged 25 Dec 2026; `checks`, `security` and `docker` green there). Branch protection on `main` is not enabled yet.
- The four axe accessibility e2e tests skip themselves; the other 12 e2e tests pass on the rebuilt stack.
- A manual click-through of PDF export (certificates, bulk PDF, analytics) and Excel import/export in the admin app, after the jsPDF 4 / react-to-pdf 3 / unzipper changes.
- `scripts/audit-gateway-webhook-secrets.ts` against the real production database (P0-05 makes the webhook secret mandatory; tenants without one can no longer take payments). The admin UI does not yet show `webhook_secret_configured`.
- Known and open: F-02 (admin session token in browser storage; the admin middleware only checks that a cookie exists). Track A.

## Log

- **25 Dec 2026:** PR #23 (all Phase 0 week 1 + track A + track C work) merged to `main` as a merge commit; `checks` and `security` pass on `main`. Started B-01 (transactional outbox, ADR 0009).
- **24 Dec 2026 (review):** Reviewed all Phase 0 work and fixed what was found: P0-09 guard no longer signs out on a network/5xx error; P0-12 storefront middleware hardening; P0-05 `webhook_secret_configured` flag plus audit script; P0-13 vendored xlsx and an admin Docker build break found by a clean build (unzipper 0.12 imports `@aws-sdk/client-s3`); P0-14 blocking audit. Full local stack rebuilt from the merged branches; e2e 12 passed, 4 skipped.
- **24 Dec 2026:** P0-06 and P0-08 (Next.js 15.5.31, React 19, middleware compiled). QA
  reported a `/login` and `/dashboard` redirect loop caused by the newly active admin middleware;
  fixed in P0-09 with the open redirect F-34. Added AGENTS.md and this log. Started P0-07.
- **24 Dec 2026 (later):** P0-07 done: every critical and server-side high advisory cleared; `make test-integration` run for the first time on this work (71/71 pass). zod 3 (browser only) split to P0-10.
- **24 Dec 2026 (later still):** P0-10 and P0-11 done. F-35 was wider than logged: every lecture duration is stored as `mm:ss`, so the watch-time rollup failed for any tenant with sessions, not one. Week 1 tickets are all done, none merged.
- **22 Dec 2026:** Found F-31 (Next.js 14 end of life) and F-32 (dependency advisories) while
  doing P0-01; P0-02 to P0-05 done. Found F-33 (middleware never compiled) on the local stack.
- **18 Dec 2026:** Roadmap, findings and sign-off written.
