# Phase 0 backlog

Phase 0 is foundation hardening: about 6 weeks for 5 engineers, approved to start on
17 December 2026. It is needed under any business model. Take tickets in order within each
track; the tracks run in parallel.

**Exit criteria:** every Critical and High finding scheduled for Phase 0 in
[findings.md](findings.md) is closed and verified, refunds revoke access automatically, and
no tenant can see another tenant's videos or data in the isolation tests.

**Every pull request:** passes `pnpm typecheck`, `pnpm lint` and `pnpm test`; adds or updates
tests; updates [findings.md](findings.md) and, if the gap is listed there,
[../architecture/security.md](../architecture/security.md#known-gaps).

## Week 1: unblock

| Ticket | Findings | Work | Done when |
| --- | --- | --- | --- |
| P0-01 | F-01 | **Done in `fix/p0-01-nextjs-upgrade`, superseded by P0-06.** Upgrade `next` in web, admin and console to the same 14.2.x release (14.2.35 or later). Dedupe the lockfile. Strip `x-middleware-subrequest` at the edge until deployed | `pnpm why next` shows one version; builds and storefront smoke test pass |
| P0-02 | F-16 | **Done in `fix/p0-02-internal-key-constant-time`, merged in PR #23.** Constant-time comparison for `INTERNAL_API_KEY` in [internal.route.ts](../../apps/learner-api/src/routes/internal.route.ts) | Unit test covers match, mismatch and length mismatch |
| P0-03 | F-14 | **Done in `fix/p0-03-tenant-commission-fields`, merged in PR #23.** Strip `platform_commission_*` from tenant gateway connection input | Test: tenant update leaves commission unchanged |
| P0-04 | F-20 | **Done in `ci/p0-04-security-and-image-workflows`, merged in PR #23.** Enable `security.yml` and `docker.yml` from [workflows-full](../../.github/workflows-full); make them required | Both run green on `main` |
| P0-05 | F-07 | **Done in `fix/p0-05-mandatory-webhook-secret`, merged in PR #23.** Require `webhook_secret` on gateway connection save; remove the `key_secret` fallback in [webhook.service.ts](../../apps/learner-api/src/services/webhook.service.ts); dedupe on the gateway event id | Tests: save without secret fails; replayed event ignored |
| P0-06 | F-31 | **Done in `fix/p0-06-nextjs-15` (15.5.31), merged in PR #23.** Upgrade web, admin and console to Next.js 15.5.28 or later (React 19 for App Router). Until then, disable the image optimiser or block `/_next/image` at the edge | `pnpm audit --prod` lists no `next` advisories; builds and smoke test pass |
| P0-07 | F-32 | **Done in `fix/p0-07-dependency-advisories`, merged in PR #23; zod moved to P0-10.** Upgrade or replace vulnerable production dependencies, request-path ones first; then make the audit job blocking | `pnpm audit --prod --audit-level=high` passes in CI |
| P0-08 | F-33 | **Done in `fix/p0-06-nextjs-15`, merged in PR #23.** Move web and admin `middleware.ts` into `src/` so they are compiled; test every redirect and tenant-host path | Build lists `ƒ Middleware`; admin `/dashboard` without a cookie redirects to `/login` |
| P0-09 | F-34 | **Done in `fix/p0-09-admin-auth-redirects`, merged in PR #23.** Only follow same-site paths from `callbackUrl` after admin sign-in; one shared helper for both call sites | Unit test: `https://example.org` and `//example.org` both land on `/dashboard` |
| P0-10 | F-32 | **Done in `fix/p0-10-zod-4`, merged in PR #23.** Move the browser apps and `packages/shared` from zod 3 to zod 4 (GHSA-mrhx-c7xc-m3w5), with `@hookform/resolvers` 5; check `@imgly/background-removal`. Then make the CI audit job block at `--audit-level=high` | `pnpm audit --prod --audit-level=high` passes; form validation unchanged in admin and web |
| P0-11 | F-35 | **Done in `fix/p0-11-watch-time-rollup`, merged in PR #23.** Trace where watch time is saved as `mm:ss` text, store seconds, and make the rollup skip and log a bad row instead of failing the whole tenant | Rollup runs clean on the demo data; a test with a bad row still rolls up the rest |

## Track A: auth and tenancy (2 engineers)

| Ticket | Findings | Work | Done when |
| --- | --- | --- | --- |
| A-01 | F-03 (done in `fix/a-01-otp-codes`, merged in PR #23) | `crypto.randomInt` codes, stored as HMAC with a pepper, attempt caps, delete on use. Migration to hash or expire existing rows | No plaintext codes in `tenant_otp_codes`; lockout test passes |
| A-02 | F-04, F-11 (done in `fix/a-02-tenant-resolution`, merged in PR #23; X-Tenant-Host not signed, see F-04) | Tenant resolution per [architecture-improvements.md §2](architecture-improvements.md#2-tenant-resolution): trusted `Host`, signed `X-Tenant-Host` from the storefront server, bounded LRU cache. Drop `x-forwarded-host` fallback in the storefront | Forged header test passes; random-host load test keeps memory flat |
| A-03 | F-02, F-10 | Write the sessions ADR. Build cookie sessions with refresh rotation and server-side revocation behind a flag, web first, then admin and console | Sign-out revokes; refresh reuse revokes the family; works on subdomain and custom domain |
| A-04 | F-10 | TOTP for operators (required) and tenant staff (optional per tenant) | Operator sign-in requires a second factor |
| A-05 | F-09 (done in `fix/a-05-require-active-tenant`, merged in PR #23; public lookups not split out, see F-09) | `requireActiveTenant` on every tenant-scoped admin router; split public tenant lookups onto a read-only router | Router enumeration test; suspended tenant gets 403 on writes |
| A-06 | F-18 (done in `fix/a-06-redis-signin-limits`, merged in PR #23) | Redis-backed sign-in limiters in all three APIs; fail closed when Redis is down | Limit holds across two processes in a test |
| A-07 | F-17 (done in `fix/a-07-sanitise-tenant-html`, merged in PR #23; CSP with nonces split out) | Shared sanitiser for tenant HTML (sidebar widget, book descriptions, test question HTML); lint rule against raw `dangerouslySetInnerHTML` | XSS payload test renders inert |

## Track B: payments and reliability (1–2 engineers)

| Ticket | Findings | Work | Done when |
| --- | --- | --- | --- |
| B-01 | F-08 (done in `fix/b-01-outbox-dispatcher`, not merged) | Write the outbox ADR. Add the `outbox` table and dispatcher per [architecture-improvements.md §4](architecture-improvements.md#4-transactional-outbox-and-events) | Crash-between-commit-and-enqueue test runs the job once |
| B-02 | F-08 | Move fulfillment, receipt emails and usage counters onto the outbox | No direct BullMQ enqueue from request handlers for these flows |
| B-03 | F-06 | Razorpay and Stripe refund webhooks: `refunds` row, `order.refunded` event, entitlement revocation worker | Integration test: refund removes access within one dispatcher cycle |
| B-04 | F-21 | Stripe `PAYMENT_PENDING` reconciliation job; retry failed platform-billing events | Stale pending order is settled or expired in a test |
| B-05 | F-12 | Design per-tenant GST invoicing ([architecture-improvements.md §12](architecture-improvements.md#12-gst-invoicing-per-tenant)) and book the accountant review. Build is Phase 1 | Design reviewed by an accountant |

## Track C: video isolation (1 engineer)

| Ticket | Findings | Work | Done when |
| --- | --- | --- | --- |
| C-01 | F-05 (done in `docs/c-01-video-ownership-adr`, merged in PR #23: ADR 0008) | Write the video-ownership ADR amending ADR 0005 | ADR merged |
| C-02 | F-05 (done in `fix/c-02-tenant-videos`, merged in PR #23) | `tenant_videos` table and migration; backfill from current lesson attachments | Every attached EVS video has an owner |
| C-03 | F-05 (done in `fix/c-03-video-ownership-checks`, merged in PR #23) | Picker lists from `tenant_videos`; attach and preview check ownership in [video-source.service.ts](../../apps/admin-api/src/services/video-source.service.ts) | Cross-tenant test: tenant B cannot list, preview or attach tenant A's video |
| C-04 | F-05 (**Blocked**: needs the EVS upload API contract; see progress.md. Interim: an operator assignment endpoint in console-api) | Uploads through admin-api to EVS, recording ownership and status | A new upload appears only in its tenant's picker |

## Track D: operations and tests (1 engineer)

| Ticket | Findings | Work | Done when |
| --- | --- | --- | --- |
| D-01 | F-15 | Sentry in the three APIs and three Next.js apps, tagged with tenant and request ids | A staging error appears in Sentry with both ids |
| D-02 | F-19 | `/health/live` and `/health/ready` (database and Redis) in every API; ECS and ALB use `ready` | Stopping Redis marks tasks unhealthy |
| D-03 | F-23 | Cross-tenant isolation suite over every learner and admin route (generated from the routers where possible) | Suite runs in CI and fails on a seeded leak |
| D-04 | F-23 | Integration tests for checkout, webhooks, refunds and sign-in; run integration tests in CI | Green in CI |
| D-05 | F-15 | Terraform remote state with locking; staging environment | `terraform plan` runs from CI against staging |

## Track E: pilot readiness

Added 22 December 2026 for the rural Assam pilot ([assam-go-to-market.md](assam-go-to-market.md)).
This track adds about 8–13 engineer-weeks to Phase 0. With 5 engineers it pushes the pilot
toward week 10; a sixth engineer keeps it at weeks 7–10.

| Ticket | Gaps | Work | Done when |
| --- | --- | --- | --- |
| E-01 | G-14 | Production Compose and Caddy on an application VPS and a video VPS, per [architecture-improvements.md §20](architecture-improvements.md#20-vps-deployment-for-the-pilot). Staging first | Staging VPS serves a demo tenant over TLS; a restore from backup is tested |
| E-02 | G-04 | Rebrand to INFODIQE across apps, emails and package names; keep the MIT copyright notice | No "Euron" left in user-facing text |
| E-03 | G-12 | Lead inbox, UTM capture, client report and request workflow; Grow add-on in the catalogue | A pilot tenant's form lead appears in the inbox with its UTM source; the monthly report renders |
| E-04 | G-13 | Consented, audited act-on-behalf mode in the console; first guided tour | An operator can build a site for a consenting tenant, and both audit logs record it |
| E-05 | G-06 | Free-plan limits: encrypted video hours and storage caps; YouTube as the default video source | A free tenant hitting the cap is blocked with a clear message |
| E-06 | G-02, G-07 | A first INFODIQE website page set and a help centre with WhatsApp support link | Live on staging |

## Non-engineering, start in week 1

These sit on the calendar, not in engineering time. Owners are the founders.

- Business model decided on 22 December 2026: a platform for institutes and teachers in
  rural Assam ([assam-go-to-market.md](assam-go-to-market.md)).
- Run 20–30 field interviews in 2–3 districts; recruit 5–10 pilot teachers or institutes.
- Run the INFODIQE trademark search.
- Hire or contract someone in Assam for onboarding and field sales.
- Start Meta business verification; open Apple and Google developer accounts.
- Book an external penetration test for the end of Phase 1.
- Start the legal and tax review: Google Play billing, DPDP, tenant data processing
  agreements, platform terms, per-tenant GST.
