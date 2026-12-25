# Findings register

Every confirmed defect and gap from the December 2026 review, in one list. Each entry names
where it lives, why it matters, the fix and how to verify it. Line numbers are from commit
`0ff040b` and will drift; search for the quoted code if a line has moved.

Severity: **Critical** is exploitable now and blocks any launch. **High** blocks a paid
launch. **Medium** must close before public launch. **Low** is hygiene.

Status: **Open** until a merged pull request closes it. Record the PR link when you close one.

Defects in the code are **F-xx**. Product and commercial gaps (features the target segment
needs that do not exist yet) are **G-xx**, listed in
[Product and commercial gaps](#product-and-commercial-gaps).

## Summary

| ID | Severity | Area | Finding | Phase | Status |
| --- | --- | --- | --- | --- | --- |
| F-01 | Critical | Web | Next.js 14.1.0 has a middleware-bypass vulnerability | 0 | Fixed in `fix/p0-06-nextjs-15` (Next 15.5.31), merged in PR #23 |
| F-02 | High | Auth | Session tokens in `localStorage` in all three apps | 0 | Open |
| F-03 | High | Auth | One-time codes from `Math.random()`, stored in plain text | 0 | Fixed in `fix/a-01-otp-codes`, merged in PR #23 |
| F-04 | High | Tenancy | learner-api trusts the client's `X-Tenant-Host`; unbounded tenant cache | 0 | Fixed in `fix/a-02-tenant-resolution`, merged in PR #23 |
| F-05 | High | Video | EVS videos are not tenant-scoped: any tenant can list and attach any video | 0 | Partly fixed in `fix/c-03-video-ownership-checks` (C-02, C-03), merged in PR #23; uploads (C-04) open |
| F-06 | High | Payments | Refunds are not handled; learners keep access | 0 | Open |
| F-07 | High | Payments | Razorpay webhooks fall back to `key_secret` | 0 | Fixed in `fix/p0-05-mandatory-webhook-secret`, merged in PR #23 |
| F-08 | High | Reliability | No transactional outbox; side effects lost on crash | 0 | Partly fixed in `fix/b-01-outbox-dispatcher` (order fulfilment on the outbox, ADR 0009), not merged; B-02 remaining |
| F-09 | High | Tenancy | Several admin routes skip `requireActiveTenant` | 0 | Fixed in `fix/a-05-require-active-tenant`, merged in PR #23 |
| F-10 | High | Auth | Sign-out does not revoke tokens; no second factor | 0 | Open |
| F-11 | High | Web | Storefront server rendering trusts client host headers | 0 | Fixed in `fix/a-02-tenant-resolution`, merged in PR #23 |
| F-12 | High | Payments | GST invoicing is not per tenant; IGST constant; no credit notes | 1 | Open |
| F-13 | High | Keys | One `CREDENTIALS_ENCRYPTION_KEY` for all tenants, no rotation | 1 | Open |
| F-14 | High | Payments | Tenants can write `platform_commission_*` | 0 | Fixed in `fix/p0-03-tenant-commission-fields`, merged in PR #23 |
| F-15 | High | Operations | No error tracking or tracing | 0 | Open |
| F-16 | Medium | Keys | `INTERNAL_API_KEY` compared with `!==` | 0 | Fixed in `fix/p0-02-internal-key-constant-time`, merged in PR #23 |
| F-17 | Medium | Web | Tenant HTML rendered without sanitising | 0 | Fixed in `fix/a-07-sanitise-tenant-html`, merged in PR #23 |
| F-18 | Medium | Auth | Sign-in rate limiters count in process memory | 0 | Fixed in `fix/a-06-redis-signin-limits`, merged in PR #23 |
| F-19 | Medium | Operations | `/health` does not check the database or Redis | 0 | Open |
| F-20 | Medium | CI | Security, image and end-to-end workflows are parked | 0 | Partly fixed: `ci/p0-04-security-and-image-workflows` (security and image workflows merged in PR #23; end-to-end still parked) |
| F-21 | Medium | Payments | Stripe orders stuck in `PAYMENT_PENDING` are never reconciled | 1 | Open |
| F-22 | Medium | Tenancy | No row-level security; isolation is application code only | 1–2 | Open |
| F-23 | Medium | Testing | Thin coverage: 35 test files, one frontend test | 0–1 | Open |
| F-24 | Medium | Network | Client IP read from client-controlled headers | 1 | Open |
| F-25 | Medium | Domains | Custom domains need a manual ACM cert and Terraform apply | 1 | Open |
| F-26 | Medium | Compliance | No DPDP data export, deletion or parental consent | 1 | Open |
| F-27 | Low | Auth | Operator sign-in reveals account state | 1 | Open |
| F-28 | Low | Auth | Bootstrap operator password is never forced to change | 1 | Open |
| F-29 | Low | UI | `hover:bg-accent` unreadable under vivid tenant colours | 1 | Open |
| F-30 | Low | Code health | Files over 3,000 lines; helpers duplicated across APIs | Ongoing | Open |
| F-31 | Critical | Web | Next.js 14 is past end of life: 14.2.35 still has critical advisories, including unauthenticated RCE in image optimisation | 0 | Fixed in `fix/p0-06-nextjs-15`, merged in PR #23 |
| F-33 | High | Web | `middleware.ts` in web and admin is never compiled, so neither middleware runs | 0 | Fixed in `fix/p0-06-nextjs-15`, merged in PR #23 |
| F-32 | High | Dependencies | Critical and high advisories in production dependencies (jsPDF, xmldom, xlsx, sharp and others) | 0–1 | Fixed in `fix/p0-07-dependency-advisories` and `fix/p0-10-zod-4`, merged in PR #23 (one documented audit exception: imgly's bundled zod) |
| F-34 | Medium | Auth | Admin sign-in follows any `callbackUrl`, including other sites (open redirect) | 0 | Fixed in `fix/p0-09-admin-auth-redirects`, merged in PR #23 |
| F-35 | Medium | Analytics | Watch-time rollup fails every run for a tenant: a duration stored as text ("00:06") is cast to a number | 0 | Fixed in `fix/p0-11-watch-time-rollup`, merged in PR #23 |

## Critical

### F-01 Next.js 14.1.0 has a middleware-bypass vulnerability

- **Where:** [apps/web/package.json:50](../../apps/web/package.json#L50) and
  [apps/admin/package.json:43](../../apps/admin/package.json#L43) pin `"next": "14.1.0"`.
  Both apps run middleware: [apps/web/middleware.ts](../../apps/web/middleware.ts) and
  [apps/admin/middleware.ts](../../apps/admin/middleware.ts). Console uses `^14.2.23`, so
  the lockfile carries two Next versions.
- **Why it matters:** Next.js versions before 14.2.25 have a publicly disclosed
  vulnerability (CVE-2025-29927) that lets a crafted request skip middleware. The web
  middleware decides the tenant host; the admin middleware guards routes.
- **Fix:** Upgrade all three apps to the same current 14.2.x release (14.2.35 or later) and
  dedupe the lockfile. Until it ships, strip the `x-middleware-subrequest` header at the
  load balancer or CDN.
- **Verify:** `pnpm why next` shows one version. A request with
  `x-middleware-subrequest: middleware` still runs middleware. `pnpm build` and the
  storefront smoke test pass.

### F-31 Next.js 14 is past end of life

Found 22 December 2026 by `pnpm audit --prod` while enabling the security workflow (P0-04).

- **Where:** every Next.js app. Upgrading to 14.2.35 (P0-01) closes CVE-2025-29927 but not
  later advisories, which are fixed only in the 15.x line.
- **What the audit lists for 14.2.35:** three critical advisories (unauthenticated remote code
  execution in the Image Optimization API, fixed in 15.5.24 and 15.5.28; remote code
  execution on Windows-hosted servers) and ten high (server-side request forgery in rewrites
  and Server Actions, a middleware bypass in Pages Router apps, several denial-of-service
  issues).
- **Interim mitigation:** before any public deployment, turn off the image optimiser
  (`images.unoptimized: true`) or block `/_next/image` at the edge, and host on Linux.
- **Fix:** upgrade web, admin and console to Next.js 15.5.28 or later. App Router on Next 15
  needs React 19, so this is a migration ticket (estimate 1–2 weeks), not a version bump.
- **Verify:** `pnpm audit --prod` lists no `next` advisories; builds and the storefront smoke
  test pass.

### F-32 Dependency advisories

Found by the same audit: 6 critical and 47 high advisories in production dependencies after
P0-01.

- **jsPDF** (critical and high; fix ≥ 4.2.1) and **xlsx** (high; no fixed version on npm,
  replace or install SheetJS from its own CDN build).
- **@xmldom/xmldom** (13 high; fix ≥ 0.8.15), **sharp** (fix ≥ 0.35.5), **dompurify**
  (fix ≥ 3.5.0), **unzipper** (zip slip; fix ≥ 0.12.5), **papaparse**, **parse5**, **zod**,
  **minimatch**, **glob**, **cross-spawn**, **ip** (no fix; replace).
- **Fix:** upgrade or replace each, starting with the ones reachable from request handling
  (jsPDF, xlsx, unzipper, dompurify, sharp). Then make the `audit` job in
  [security.yml](../../.github/workflows/security.yml) blocking by removing
  `continue-on-error`.
- **Verify:** `pnpm audit --prod --audit-level=high` passes.

### F-33 Middleware in web and admin never runs

Found 23 December 2026 while running the stack locally.

- **Where:** [apps/web/middleware.ts](../../apps/web/middleware.ts) and
  [apps/admin/middleware.ts](../../apps/admin/middleware.ts). Both apps keep their routes in
  `src/app`, and Next.js only picks up middleware next to the `app` folder, so it must be
  `src/middleware.ts`. The built `middleware-manifest.json` of both apps is empty.
- **Effect seen locally:** admin `/dashboard` renders without a session cookie instead of
  redirecting to `/login` (the client-side check and the APIs still require a token, so no
  data is exposed), and `/signup` returns 404 instead of redirecting to `/start`. On the
  storefront the `x-tenant-host` header is never set, so server rendering falls back to the
  `Host` header (see F-11).
- **Fix:** move both files to `src/middleware.ts`, then test every redirect and the tenant
  host handling, because this turns on code that has never run in a build. Do it with or
  after P0-06 (Next.js 15).
- **Verify:** the build output lists `ƒ Middleware`; admin `/dashboard` without a cookie
  redirects to `/login`; `/signup` redirects to `/start`.

## High

### F-02 Session tokens in `localStorage`

- **Where:** Bearer tokens are kept in browser storage in web, admin and console, for
  example [apps/admin/src/lib/api/axios.ts](../../apps/admin/src/lib/api/axios.ts),
  [apps/console/src/context/AuthContext.tsx](../../apps/console/src/context/AuthContext.tsx)
  and [apps/web/src/components/sections/login-form.tsx](../../apps/web/src/components/sections/login-form.tsx).
  Listed in [security.md](../architecture/security.md#known-gaps).
- **Why it matters:** Any XSS in any of the three apps steals sessions. Combined with F-17,
  a compromised tenant staff account can script learners' sessions.
- **Fix:** HttpOnly, Secure, SameSite cookie sessions for the browser apps, with CSRF
  protection. Keep bearer tokens only for the mobile client (native token mode). Design in
  [architecture-improvements.md §1](architecture-improvements.md#1-sessions-and-tokens).
- **Verify:** No token is readable from `document.cookie` or storage in any app. Sign-in,
  refresh and sign-out work on a subdomain and on a custom domain.

### F-03 One-time codes from `Math.random()`, stored in plain text

- **Where:** [apps/learner-api/src/services/otp.service.ts:16](../../apps/learner-api/src/services/otp.service.ts#L16)
  and [apps/admin-api/src/services/otp.service.ts:17](../../apps/admin-api/src/services/otp.service.ts#L17).
  Stored in `tenant_otp_codes.code TEXT` at
  [db/migrations/0001_init.sql:2562](../../db/migrations/0001_init.sql#L2562).
- **Why it matters:** `Math.random()` is predictable. A database read leaks every live code.
- **Fix:** Generate with `crypto.randomInt`. Store an HMAC or SHA-256 of the code with a
  server pepper, compare in constant time, cap attempts per code and per identifier, and
  delete on use.
- **Verify:** Unit test that codes come from `crypto`. The column holds no plaintext codes.
  Five wrong attempts lock the code.

### F-04 learner-api trusts the client's `X-Tenant-Host`

- **Where:** [apps/learner-api/src/middlewares/tenant-resolver.middleware.ts:348](../../apps/learner-api/src/middlewares/tenant-resolver.middleware.ts#L348)
  reads `x-tenant-host` first. The cache at
  [line 44](../../apps/learner-api/src/middlewares/tenant-resolver.middleware.ts#L44) is a
  `Map` with no size bound.
- **Why it matters:** Any caller can claim to be any tenant's storefront. Arbitrary host
  values grow the cache until the process runs out of memory.
- **Fix:** Resolve from the real `Host` behind a trusted proxy. Accept `X-Tenant-Host` only
  from the storefront's server, signed or over an internal network, and accept a signed
  tenant claim from the mobile app. Replace the `Map` with a bounded LRU with TTL. Design in
  [architecture-improvements.md §2](architecture-improvements.md#2-tenant-resolution).
- **Verify:** A request with a forged header resolves to the host's tenant, or is rejected.
  A load test with random hosts keeps memory flat.
- **Decision (A-02):** `X-Tenant-Host` is not HMAC-signed. About 40 browser call sites send it and a browser cannot hold a secret, so signing only the server path would protect nothing. What protects tenants is that learner tokens are bound to the resolved tenant (`auth.middleware.ts`). The header now only selects a tenant, only when the request's own `Host` is not a tenant host, and must be a valid host name. Mobile's signed tenant claim moves to A-03 (sessions). Not solved: a client that invents many *valid-looking* hosts still costs one database lookup each; rate-limit that at the edge.

### F-05 EVS videos are not tenant-scoped

- **Where:** [apps/admin-api/src/services/video-source.service.ts:164](../../apps/admin-api/src/services/video-source.service.ts#L164)
  (`listEvsVideos`) lists the whole EVS library with one platform `EVS_API_KEY`. The
  attach path at [line 81](../../apps/admin-api/src/services/video-source.service.ts#L81)
  only checks the id format. See [video.md](../architecture/video.md#7-gaps).
- **Why it matters:** Any tenant admin can see, preview and attach another tenant's paid
  videos. euron-video-system is single-organisation by design, and the LMS cannot upload to
  it, so the fix must live in the LMS.
- **Fix:** A `tenant_videos` ownership table in the LMS. Uploads go through admin-api, which
  records ownership. List filters by tenant; attach and preview check ownership. Design in
  [architecture-improvements.md §3](architecture-improvements.md#3-video-ownership). Estimate
  2.5–3.5 weeks.
- **Verify:** Cross-tenant test: tenant B cannot list, preview or attach tenant A's video.
- **Status:** ADR 0008 (C-01), `tenant_videos` with backfill (C-02) and the list/resolve/preview/attach/playback checks (C-03) are done on `fix/c-03-video-ownership-checks`, merged in PR #23. Uploads through admin-api (C-04) are not: this repo has no EVS upload contract, and until then videos reach `tenant_videos` only by backfill, a seed or an operator. The picker therefore lists nothing for a tenant with no owned videos. An operator assignment endpoint in the console is also not built yet.

### F-06 Refunds are not handled

- **Where:** [apps/learner-api/src/services/webhook.service.ts](../../apps/learner-api/src/services/webhook.service.ts)
  handles payment events only. See
  [payments-and-currency.md §8](../architecture/payments-and-currency.md#8-gaps).
- **Why it matters:** A refund in the gateway dashboard leaves the order `PAID` and the
  learner keeps access until staff revoke it by hand.
- **Fix:** Handle Razorpay `refund.processed` and Stripe `charge.refunded`. Write the
  `refunds` table, revoke entitlements through the outbox, invalidate offline licences and
  issue a credit note (F-12).
- **Verify:** Integration test: a refund webhook moves the order to refunded and the learner
  loses access within one dispatcher cycle.

### F-07 Razorpay webhooks fall back to `key_secret`

- **Where:** [apps/learner-api/src/services/webhook.service.ts:115](../../apps/learner-api/src/services/webhook.service.ts#L115)
  and [line 222](../../apps/learner-api/src/services/webhook.service.ts#L222):
  `webhook_secret ?? key_secret`. The event id is read from the body with a time-based
  fallback.
- **Fix:** Make `webhook_secret` mandatory when a connection is saved. Reject webhooks for a
  connection without one. Dedupe on the gateway's event id header only.
- **Verify:** Saving a connection without a webhook secret fails. A replayed event is ignored.

### F-08 No transactional outbox

- **Where:** Across all APIs. Fulfillment, emails and usage counters are queued after the
  commit, directly to BullMQ.
- **Why it matters:** A crash between commit and enqueue loses the side effect: a paid order
  with no enrollment, or a missing receipt.
- **Fix:** An `outbox` table written in the same transaction, and a dispatcher that publishes
  to BullMQ. It becomes the event bus for WhatsApp, push and refunds. Design in
  [architecture-improvements.md §4](architecture-improvements.md#4-transactional-outbox-and-events).
- **Verify:** Kill the API between commit and enqueue in a test; the job still runs once.

- **Status:** B-01 (`fix/b-01-outbox-dispatcher`, ADR 0009) puts order fulfilment on the
  outbox: the Razorpay and Stripe webhook handlers and the verify-payment fallback write
  the `order.paid` row in the same transaction as the PAID update, and a polling
  dispatcher publishes it (outbox id as the BullMQ job id). Receipt emails, usage
  counters and the cart/checkout direct enqueues move in B-02; refunds use the outbox
  in B-03.

### F-09 Admin routes skip `requireActiveTenant`

- **Where:** [apps/admin-api/src/routes/v1.route.ts:218-228](../../apps/admin-api/src/routes/v1.route.ts#L218-L228):
  `/pages`, `/tenants` and `/upload`, plus the certificate template, designer and assignment
  routes.
- **Why it matters:** A suspended tenant can still edit pages, upload files and change
  certificate settings.
- **Fix:** Add `requireActiveTenant` to every tenant-scoped router. Keep the public tenant
  lookups (`/tenants/:id`, `/slug/:slug`, `/domain/:domain`, `/:id/layout`) on a separate
  read-only router.
- **Verify:** A test enumerates mounted routers and fails if a tenant-scoped one lacks the
  middleware. A suspended tenant gets 403 on writes.
- **Status:** Fixed in `fix/a-05-require-active-tenant` (merged in PR #23). `/pages`, `/tenants`, `/upload` and the three certificate routers are now behind `requireActiveTenant`. The public lookups were not moved to a separate router: the middleware only marks the request and the check runs inside `authenticateTenantUser`, so routes that never authenticate are unaffected. `tests/routes/tenant-status-mounts.test.ts` fails if a mount is neither guarded nor on its exempt list (with reasons). Suspended tenants keep reads and the billing routes.

### F-10 Sign-out does not revoke tokens; no second factor

- **Where:** Learner JWTs default to 30 days
  ([apps/learner-api/src/services/auth.service.ts:882](../../apps/learner-api/src/services/auth.service.ts#L882)).
  Operator and staff sign-out is client-only; the token lives 24 hours.
- **Fix:** Short-lived access tokens (15 minutes) with rotating refresh tokens stored
  server-side, revoked on sign-out, password change and suspension. TOTP for operators and
  tenant staff. The mobile app already expects refresh-token rotation.
- **Verify:** A token used after sign-out returns 401. Refresh-token reuse revokes the family.

### F-11 Storefront server rendering trusts client host headers

- **Where:** [apps/web/src/lib/template.server.ts:15-17](../../apps/web/src/lib/template.server.ts#L15-L17)
  falls back to `x-forwarded-host`. [apps/web/middleware.ts:93](../../apps/web/middleware.ts#L93)
  takes `host` and forwards it as `x-tenant-host`.
- **Why it matters:** Behind a CDN, a forged host can render tenant B's page under tenant A's
  cache key: cache poisoning.
- **Fix:** Derive the host only from the trusted edge (Cloudflare or the ALB), include it in
  the cache key, and drop `x-forwarded-host` from the fallback.
- **Verify:** A request with a mismatched `x-forwarded-host` renders the `Host` tenant.
- **Found while fixing:** `sitemap.xml`, `robots.txt` and `llms.txt` skipped the middleware (their path has a dot), so a client could set `x-tenant-id` and `x-forwarded-host` and shape output that `llms.txt` caches publicly for an hour. They now go through tenant resolution.

### F-12 GST invoicing is not per tenant

- **Where:** IGST is a constant at
  [apps/admin-api/src/utils/company-constants.ts:10](../../apps/admin-api/src/utils/company-constants.ts#L10)
  and [apps/learner-api/src/utils/company-constants.ts:5](../../apps/learner-api/src/utils/company-constants.ts#L5).
  `payment_receipt_counters` is keyed by fiscal year only
  ([db/migrations/0001_init.sql:1616](../../db/migrations/0001_init.sql#L1616)). Invoice
  numbering lives in the two `invoice.repository.ts` files. No credit notes.
- **Why it matters:** Each institute is the merchant (ADR 0007) and needs its own gap-free
  invoice series, correct CGST/SGST versus IGST by place of supply, and credit notes for
  refunds.
- **Fix:** Per-tenant GSTIN, state and invoice prefix; counters keyed by
  `(tenant_id, fiscal_year)`; tax computed from the place of supply; a credit-note document.
  Review with an accountant before taking money in India.
- **Verify:** Two tenants each get series starting at 1. An inter-state sale shows IGST. A
  refund produces a credit note.

### F-13 One encryption key for every tenant

- **Where:** [apps/admin-api/src/config/index.ts:143](../../apps/admin-api/src/config/index.ts#L143).
  No key id, no rotation, no envelope encryption; `openSecret` accepts unprefixed values as
  plaintext.
- **Fix:** Envelope encryption with AWS KMS: a data key per tenant, wrapped by a KMS key,
  with a key id stored next to each ciphertext and a rotation job. Reject unprefixed values.
  Design in [architecture-improvements.md §5](architecture-improvements.md#5-secrets-and-keys).
- **Verify:** Rotating the KMS key and re-wrapping data keys leaves gateway connections
  working.

### F-14 Tenants can write `platform_commission_*`

- **Where:** Gateway connection create and update in
  [apps/admin-api/src/services/gateway-connection.service.ts](../../apps/admin-api/src/services/gateway-connection.service.ts).
- **Fix:** Strip these fields from tenant input. Only console-api (operators) may set them.
- **Verify:** A tenant update with `platform_commission_pct` leaves the stored value unchanged.

### F-15 No error tracking or tracing

- **Where:** Logging goes only to CloudWatch. No Sentry, APM or distributed tracing.
- **Fix:** Sentry in all APIs, Next.js apps and the mobile app, tagged with tenant id and
  request id. OpenTelemetry traces across the APIs and BullMQ workers.
- **Verify:** A thrown error in staging appears in Sentry with tenant and request ids.

## Medium

### F-16 `INTERNAL_API_KEY` compared with `!==`

- **Where:** [apps/learner-api/src/routes/internal.route.ts:17](../../apps/learner-api/src/routes/internal.route.ts#L17).
- **Fix:** `crypto.timingSafeEqual` on equal-length buffers. Prefer network isolation for
  internal routes as well.

### F-17 Tenant HTML rendered without sanitising

- **Where:** The custom-HTML sidebar widget
  ([apps/web/src/components/layout/sidebar.tsx](../../apps/web/src/components/layout/sidebar.tsx)),
  book descriptions in book templates, and test question HTML in result and attempt views
  ([apps/web/src/components/test-attempt/HighlightablePassage.tsx](../../apps/web/src/components/test-attempt/HighlightablePassage.tsx)).
- **Fix:** Sanitise with DOMPurify (or `sanitize-html` on the server) through one shared
  helper. Add a CSP with nonces. Lint against raw `dangerouslySetInnerHTML` outside the helper.
- **Done in A-07:** one parse5-based helper, `@open-mtlms/shared/sanitize`, used at every sink
  (sidebar widgets, book descriptions, test question HTML, EPUB summaries, lesson text), and an
  ESLint rule that rejects `dangerouslySetInnerHTML` unless it wraps `sanitizeHtml()` (`<style>`
  and `<script>` are exempt: theme CSS is validated, JSON-LD is escaped).
- **Found while fixing:** the existing lms-templates sanitiser was a regex that let
  `href="java&#x73;cript:..."` through (a live `javascript:` link in lesson text). And three KaTeX
  fallbacks returned raw user text as HTML when KaTeX threw. Both fixed.
- **Behaviour change:** custom-HTML sidebar widgets no longer run scripts, inline handlers, `id`s,
  inline styles other than `text-align`, or iframes outside YouTube/Vimeo.
- **Not done:** the CSP with nonces. It needs the Next.js nonce plumbing and an audit of inline
  scripts (analytics), so it is a separate ticket.

### F-18 Sign-in rate limiters count in process memory

- **Where:** console-api and admin-api limiters are in memory; learner-api falls back to
  memory when Redis is down ([apps/learner-api/src/routes/auth.route.ts:80](../../apps/learner-api/src/routes/auth.route.ts#L80)).
- **Fix:** Redis-backed limiters everywhere. Fail closed for sign-in when Redis is down.
- **Status:** Fixed in `fix/a-06-redis-signin-limits` (merged in PR #23). Shared Lua INCR+PEXPIRE limiter in all three APIs; 429 with `Retry-After`; 503 when Redis is down (1s timeout, 5s circuit). Behaviour change: a Redis outage now blocks sign-in by design.

### F-19 `/health` does not check dependencies

- **Where:** [apps/admin-api/src/routes/v1.route.ts:77](../../apps/admin-api/src/routes/v1.route.ts#L77)
  and the equivalents in the other APIs.
- **Fix:** `/health/live` (process) and `/health/ready` (database and Redis, with timeouts).
  Point ECS and the ALB at `ready`.

### F-20 Security, image and end-to-end workflows are parked

- **Where:** [.github/workflows-full/](../../.github/workflows-full) holds `security.yml`,
  `docker.yml`, `e2e.yml`, `terraform.yml` and `ci.yml`. Only
  [checks.yml](../../.github/workflows/checks.yml) runs.
- **Fix:** Enable `security.yml` (dependency and code scanning) and `docker.yml` in Phase 0,
  and `e2e.yml` once the suite is stable. Make them required checks on `main`.

### F-21 Stripe orders stuck in `PAYMENT_PENDING`

- **Fix:** A scheduled reconciliation job that queries Stripe for pending orders older than
  N minutes and settles or expires them. Retry failed platform-billing events.

### F-22 No row-level security

- **Where:** `tenant_id` filters on 128 of 167 tables, applied in repository code only.
- **Fix:** Extend cross-tenant tests now (F-23). Add Postgres RLS policies keyed on a
  per-transaction `app.tenant_id` setting within the first year. Design in
  [architecture-improvements.md §9](architecture-improvements.md#9-row-level-security-as-a-second-layer).

### F-23 Thin test coverage

- **Where:** 35 test files and one frontend test. 13 integration suites and 3 end-to-end
  specs exist but need Docker.
- **Fix:** Phase 0 adds a cross-tenant isolation suite over every learner and admin route,
  and integration tests for checkout, webhooks, refunds and auth. Run integration tests in CI.

### F-24 Client IP read from client-controlled headers

- **Where:** Login session IPs and the buyer-country snapshot read `cf-connecting-ip` or the
  first `X-Forwarded-For` value. `TRUST_PROXY` must match the real proxy count.
- **Fix:** Trust `cf-connecting-ip` only when the request came through Cloudflare (verify
  origin), otherwise use Express's `req.ip` with the correct `trust proxy` setting.

### F-25 Custom domains need manual infrastructure work

- **Where:** [docs/guides/deploy-aws.md §5](../guides/deploy-aws.md): a manual ACM
  certificate, a Terraform apply and a CNAME per domain. The ALB has a certificate limit per
  listener. The Cloudflare for SaaS integration in
  [apps/admin-api/src/services/cloudflare-domain.service.ts](../../apps/admin-api/src/services/cloudflare-domain.service.ts)
  is coded but has no edge in front of it.
- **Fix:** Put Cloudflare for SaaS in front of the ALB as the fallback origin. Design in
  [architecture-improvements.md §6](architecture-improvements.md#6-custom-domains-and-edge).

### F-26 No DPDP data export, deletion or parental consent

- **Fix:** Learner data export and deletion requests, verifiable parental consent for
  minors, retention schedules and a consent record. Estimate 2–3 weeks. Main obligations
  apply from about May 2027.

### F-34 Admin sign-in follows any `callbackUrl` (open redirect)

- **Where:** [apps/admin/src/app/(auth)/login/page.tsx](../../apps/admin/src/app/(auth)/login/page.tsx) and
  [apps/admin/src/lib/hooks/use-auth.ts](../../apps/admin/src/lib/hooks/use-auth.ts) decode `callbackUrl` and pass it
  to the router without checking it. A link such as `/login?callbackUrl=https://example.org`
  sends a tenant admin to another site straight after a real sign-in, which suits phishing.
- **Found:** 24 Dec 2026, while testing the middleware fix (F-33), which now sends every
  signed-out admin request through `/login?callbackUrl=...`.
- **Fix:** accept only paths that start with a single `/` (not `//` or `/\`); otherwise use
  `/dashboard`. Share one helper between the two call sites and add a unit test.
- **Verify:** `callbackUrl=https://example.org` and `callbackUrl=//example.org` both land on
  `/dashboard`.

### F-35 Watch-time rollup fails for a tenant

- **Where:** the learner-api `[watch-time]` rollup job. Logged every 5 minutes on the local
  stack on 24 Dec 2026: `rollup failed for tenant=...: invalid input syntax for type numeric:
  "00:06"`.
- **Effect:** the rollup failed for every tenant with a session on a lecture that has a clock-string duration (all 15 timed demo lectures), so watch-time totals, average completion and drop-off buckets were never written.
- **Cause:** `lectures.duration` is text and the admin saves `mm:ss`; the rollup cast it with `::numeric`.
- **Fix:** find where the value is written, store seconds, and make the rollup skip (and log)
  a bad row instead of failing the whole tenant.

## Low

- **F-27** The operator sign-in answers differently for an inactive account or one without a
  password, before checking the password. Return one generic error.
- **F-28** The `bootstrap-operator` script prints a one-time password but nothing forces a
  change at first sign-in. Add a `must_change_password` flag.
- **F-29** `hover:bg-accent` remains in shared components (web and core `Button` outline and
  ghost variants). Replace with a contrast-safe token.
- **F-30** Several files exceed 3,000 lines, for example
  [apps/console/src/app/(admin)/tenants/[id]/page.tsx](../../apps/console/src/app/%28admin%29/tenants/%5Bid%5D/page.tsx)
  (4,192) and [apps/admin-api/src/repositories/analytics.repository.ts](../../apps/admin-api/src/repositories/analytics.repository.ts)
  (3,083). `db/types.ts` and helpers are duplicated across the three APIs. Split files as
  you touch them; move shared helpers into `packages/`.

## Also noted

- Tenant admin lookups `/api/v1/tenants/:id`, `/slug/:slug`, `/domain/:domain` and
  `/:id/layout` are public by design (storefront metadata). Confirm they return no private
  fields.
- Any staff member can read the platform subscription and its invoice link, by design.
  Revisit if tenants ask for role-restricted billing.
- Hard-deleting a tenant needs `tenants.manage`, not the seeded `tenants.delete`.

## Product and commercial gaps

Added 18 and 22 December 2026 from [commercial-readiness.md](commercial-readiness.md) and
[assam-go-to-market.md](assam-go-to-market.md). These are missing capabilities, not defects.
Priority: **Pilot** is needed for the first pilot (weeks 7–10), **Paid** before paid platform
plans, **Launch** before full public launch, **Later** after launch.

| ID | Priority | Gap | Effort (eng-weeks) | Design | Status |
| --- | --- | --- | --- | --- | --- |
| G-01 | Paid | Platform-collected UPI payments with split payouts and teacher KYC | 4–6 | [§14](architecture-improvements.md#14-platform-collected-payments-and-payouts) | Open |
| G-02 | Pilot (site), Paid (growth loops) | INFODIQE website, signup funnel tracking, "Powered by" badge, referrals, lifecycle emails | 4–6, plus content | [§18](architecture-improvements.md#18-infodiqe-website-and-growth-loops) | Open |
| G-03 | Later | Creator tools: digital downloads, bookings, webinars, drips, upsells, community, affiliates | 6–10 | n/a | Deferred |
| G-04 | Pilot | Rebrand from Euron to INFODIQE (about 21 app files, docs, emails, packages); trademark search | 1–2 | n/a | Open |
| G-05 | Paid | Abuse controls: signup verification, custom-HTML publishing rules, takedown process | 1–2, plus policy | n/a | Open |
| G-06 | Pilot | Free-tier limits: cap encrypted video hours and storage; default to unlisted YouTube | Configuration | n/a | Open |
| G-07 | Pilot | Support: help centre, WhatsApp support inbox, status page, terms and policies | 1–2, plus people | n/a | Open |
| G-08 | Paid | Assamese UI (then Bengali and Hindi); translation framework in web, admin and mobile | 4–6, plus translation | [§13](architecture-improvements.md#13-localisation) | Open |
| G-09 | Paid | Offline fee recording: cash and direct UPI, instalments, WhatsApp receipts | 2–3 | [§15](architecture-improvements.md#15-offline-fees-and-hybrid-coaching) | Open |
| G-10 | Paid | Low-bandwidth delivery: low video renditions, offline-capable web app, lighter pages | 2–3 | [§17](architecture-improvements.md#17-low-bandwidth-delivery) | Open |
| G-11 | Launch | Hybrid coaching: attendance, timetable, WhatsApp updates to parents | 3–4 | [§15](architecture-improvements.md#15-offline-fees-and-hybrid-coaching) | Open |
| G-12 | Pilot | Marketing service Stage 1: lead inbox, UTM attribution, client report, request workflow, Grow add-on | 4–6 | [§16](architecture-improvements.md#16-leads-and-the-marketing-service) | Open |
| G-13 | Pilot | Assisted onboarding: consented, audited "act on behalf of tenant" mode; guided tours; Assamese tutorials | 1–2 | [§19](architecture-improvements.md#19-assisted-onboarding) | Open |
| G-14 | Pilot | VPS production deployment: production Compose, Caddy TLS, backups, separate video VPS | 1.5–2.5 | [§20](architecture-improvements.md#20-vps-deployment-for-the-pilot) | Open |
