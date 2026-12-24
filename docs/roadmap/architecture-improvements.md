# Architecture improvements

The target design for each change in the launch plan. Each section states the current
state, the target, the main decisions and the findings it closes
([findings.md](findings.md)). Read [../architecture/HLD.md](../architecture/HLD.md) first.

These are proposals approved at the level of direction in the
[review](review-and-signoff.md). Write an ADR in [../adr/](../adr) before building any
section marked **ADR needed**.

## Target picture

```mermaid
flowchart LR
  subgraph Edge
    CF[Cloudflare for SaaS<br/>custom hostnames + TLS + WAF]
  end
  subgraph Clients
    WEB[Storefront web]
    ADM[Tenant admin]
    CON[Operator console]
    MOB[Mobile app]
  end
  CF --> ALB[ALB]
  WEB & ADM & CON --> CF
  MOB --> CF
  ALB --> LAPI[learner-api<br/>+ mobile API]
  ALB --> AAPI[admin-api]
  ALB --> CAPI[console-api]
  LAPI & AAPI & CAPI --> PG[(Postgres<br/>+ outbox table)]
  PG --> DISP[Outbox dispatcher] --> Q[BullMQ / Redis]
  Q --> W[Workers: fulfillment, email,<br/>refunds, push, WhatsApp]
  W --> SES[SES]
  W --> FCM[FCM / APNs]
  W --> WAG[WhatsApp gateway<br/>send API]
  WAG -- signed webhooks --> LAPI
  AAPI -- uploads, ownership --> EVS[euron-video-system]
  LAPI -- playback sessions --> EVS
  LAPI & AAPI & CAPI -.-> OBS[Sentry + OpenTelemetry]
```

## 1. Sessions and tokens

Closes F-02, F-10, F-27, F-28. **ADR needed.**

- **Today:** Bearer JWTs in `localStorage` in web, admin and console. Learner tokens live
  30 days; staff and operator tokens 24 hours. Sign-out is client-side.
- **Target, browser apps:** HttpOnly, Secure, `SameSite=Lax` session cookies set by the API
  on the request's own host. Access token 15 minutes, refresh token rotated on use and
  stored hashed in a `sessions` table with a family id. Reuse of a rotated refresh token
  revokes the family. CSRF protection with a double-submit token on state-changing requests.
- **Target, mobile:** Native token mode. The same refresh-token rotation, with tokens in the
  device keystore. The mobile app already expects this contract.
- **Cookie domains:** One cookie per host. A tenant on `academy.example.com` gets a cookie on
  that host; a tenant on `slug.platform.com` gets one on that subdomain. Never set a cookie on
  the platform's apex domain for tenant sessions.
- **Revocation:** Sign-out, password change, membership suspension and tenant suspension
  delete the session rows. The auth middleware checks the session on refresh, not on every
  request.
- **Second factor:** TOTP for operators and tenant staff, required for operators.
- **Migration:** Ship cookie sessions behind a flag per app, run both for one release, then
  remove the `localStorage` path.

## 2. Tenant resolution

Closes F-04, F-11, F-24.

- **Today:** [tenant-resolver.middleware.ts](../../apps/learner-api/src/middlewares/tenant-resolver.middleware.ts)
  trusts `X-Tenant-Host` from any caller and caches in an unbounded `Map`. The storefront
  falls back to `x-forwarded-host`.
- **Target order of trust:**
  1. Browser requests: the `Host` header as forwarded by the trusted edge, with Express
     `trust proxy` set to the exact proxy count.
  2. Storefront server-to-API calls: `X-Tenant-Host` accepted only with a valid HMAC
     signature from the web app's server (shared secret), or only on the internal network.
  3. Mobile: a signed tenant claim inside the access token, chosen at sign-in by academy code
     or deep link.
- **Cache:** A bounded LRU (for example `lru-cache`) with TTL, keyed by verified host only.
  Negative results cached briefly so unknown hosts cannot thrash the database.
- **CDN cache key:** Host plus path. Never render with a host the edge did not verify.

## 3. Video ownership

Closes F-05. **ADR needed** (amends [ADR 0005](../adr/0005-evs-for-video.md)).

- **Today:** One `EVS_API_KEY`. `listEvsVideos` returns the whole library. Attach checks only
  the id format. The LMS cannot upload to EVS.
- **Target:** The LMS is the owner of record.
  - A `tenant_videos` table: `tenant_id`, `evs_video_id`, `title`, `status`, `created_by`,
    timestamps; unique on `evs_video_id`.
  - Uploads go through admin-api: it requests an upload from EVS, records the row as
    `UPLOADING`, and updates status from EVS callbacks or polling.
  - The picker lists from `tenant_videos`, not from EVS.
  - Attach and preview check `tenant_videos.tenant_id = req.tenantId`.
  - Playback viewer ids stay `tenantId:role:userId`, as today.
  - A one-time backfill assigns existing videos to tenants from current lesson attachments;
    unassigned videos stay operator-only.
- **Later:** If EVS gains organisations, map one EVS organisation per tenant and keep the
  table as a cache.
- **Estimate:** 2.5–3.5 weeks.

## 4. Transactional outbox and events

Closes F-06, F-08, F-21. Foundation for WhatsApp, push and live-class reminders.
**ADR needed.**

- **Table:** `outbox(id, tenant_id, topic, payload jsonb, idempotency_key unique,
  created_at, published_at, attempts, last_error)`.
- **Write:** Services insert outbox rows in the same Kysely transaction as the business
  change. No direct BullMQ calls from request handlers.
- **Dispatch:** A dispatcher polls with `FOR UPDATE SKIP LOCKED`, publishes to BullMQ with the
  outbox id as the job id, and marks the row published. Consumers are idempotent on the
  outbox id.
- **First topics:** `order.paid`, `order.refunded`, `enrollment.granted`,
  `enrollment.revoked`, `otp.requested`, `invoice.issued`, `batch.session.scheduled`.
- **Refunds:** Razorpay and Stripe refund webhooks write a `refunds` row and emit
  `order.refunded`; a worker revokes entitlements, invalidates offline licences and issues a
  credit note.
- **Reconciliation:** A scheduled job settles or expires Stripe orders stuck in
  `PAYMENT_PENDING`.

## 5. Secrets and keys

Closes F-07, F-13, F-14, F-16.

- **Envelope encryption:** A KMS key per environment. A data key per tenant, stored wrapped
  in a `tenant_keys` table with a key id. Each sealed secret stores `v1:<key_id>:<ciphertext>`.
  Unprefixed plaintext is rejected.
- **Rotation:** Re-wrap data keys when the KMS key rotates; a job re-encrypts secrets when a
  tenant data key rotates.
- **Webhook secrets:** Mandatory on save; no fallback to `key_secret`.
- **Commission fields:** Writable only through console-api.
- **Internal calls:** `timingSafeEqual` for `INTERNAL_API_KEY`, and internal routes reachable
  only inside the VPC.

## 6. Custom domains and edge

Closes F-25. Reuses [cloudflare-domain.service.ts](../../apps/admin-api/src/services/cloudflare-domain.service.ts).

- **Today:** Each domain needs a manual ACM certificate, a Terraform apply and a CNAME. The
  ALB has a per-listener certificate limit.
- **Target:** Cloudflare for SaaS in front of the ALB.
  - The platform zone has a fallback origin pointing at the ALB.
  - A tenant adds a CNAME to the platform's customer-facing hostname. admin-api creates the
    custom hostname through the existing service; Cloudflare issues and renews TLS.
  - The tenant admin domain screen shows DNS instructions, verification status, apex and
    `www` handling with redirects, and removal. Most of this is coded.
  - Tenant resolution uses the verified host (§2). CORS allows each verified domain.
  - Platform DNS: Route 53 zone, wildcard certificate for `*.platform`, CAA records, and SPF,
    DKIM and DMARC for the platform's sending domain.
- **Fallback:** Keep the ACM-per-domain path documented in
  [../guides/deploy-aws.md](../guides/deploy-aws.md) for an outage of Cloudflare for SaaS.
- **Estimate:** 2–3 weeks.

## 7. Mobile API

**ADR needed.** Contract source: the vendored client in
[euron-open-lms-mobile-application](https://github.com/euron-sde-team/euron-open-lms-mobile-application).

- **Shape:** A `/mobile/v1` router inside learner-api, reusing its services. About 30% of the
  app's ~80 endpoints map directly to existing routes, 40% need adapters and 30% are new.
- **New capabilities:** native token mode with refresh rotation (§1); device registration and
  limits; push-token registration; offline-download licences for AES-128 HLS, with
  revalidation and revocation on refund; test series and books screens.
- **Tenancy:** The tenant comes from the signed claim (§2), chosen by academy code or deep
  link. One platform app at launch; white-label builds per tenant as a paid tier.
- **Payments:** Android with Razorpay or Google Play Billing per legal review; no iOS
  purchase at launch.
- **v1 scope:** Keep offline downloads. Drop lecture Q&A, two-factor sign-in and notes.
- **Estimate:** scoped server API 9–11 weeks; full parity 15–20.

## 8. WhatsApp integration

Depends on §4. Uses [euron-open-whatsapp-gateway](https://github.com/euron-sde-team/euron-open-whatsapp-gateway).

- **Gateway work (in the gateway repo):** a developer send API with scoped API keys and the
  existing `Idempotency-Key` semantics; signed outbound webhooks for delivery status and
  inbound messages.
- **LMS work:** map each LMS tenant to a gateway tenant; single sign-on from tenant admin into
  the gateway inbox; an outbox consumer that sends templates for one-time codes, receipts,
  class reminders, certificates and abandoned carts; learner context (enrollments, orders)
  shown in the inbox; WhatsApp opt-in captured at sign-up and checkout.
- **Numbers:** One platform number for pilot tenants; tenant-owned accounts through Embedded
  Signup once Meta approves Tech Provider status.
- **SMS fallback** for one-time codes when WhatsApp delivery fails.
- **Estimate:** 7–10 weeks, plus 2–6 weeks of Meta approvals on the calendar.

## 9. Row-level security as a second layer

Closes F-22. **ADR needed.** Target: within the first year.

- Each request opens its transaction with `SET LOCAL app.tenant_id = $1`.
- RLS policies on every table with `tenant_id`: `USING (tenant_id = current_setting('app.tenant_id'))`.
- console-api uses a separate role with `BYPASSRLS` for operator work.
- Roll out table by table, starting with orders, enrollments, members and videos. Keep the
  application filters; RLS is defence in depth.

## 10. Observability and operations

Closes F-15, F-19, F-20.

- Sentry in every app, tagged with `tenant_id`, `request_id` and release.
- OpenTelemetry tracing across the three APIs and BullMQ workers, exported to the chosen APM.
- `/health/live` and `/health/ready` (database and Redis) on every API.
- Separate staging and production. Migrations run in the pipeline. Point-in-time recovery on
  RDS, with a tested restore. Terraform remote state with locking.
- Enable the parked security and image workflows; make them required.
- Uptime checks on every service and tenant domain with
  [uptime-monitor](https://github.com/euron-sde-team/uptime-monitor).
- Runbooks and on-call for all three stacks: LMS, euron-video-system and the WhatsApp gateway.

## 11. Live cohort classes

- Sessions inside a batch: schedule, instructor, join link. Only enrolled learners can join.
- Zoom (or Google Meet) integration for launch, with attendance capture. LiveKit later for an
  embedded, branded experience.
- Recordings uploaded to EVS through §3 and attached to the batch.
- Reminders by email, WhatsApp and push through the outbox, plus ICS calendar invites.
- **Estimate:** 4–6 weeks. Held until the beachhead is confirmed.

## 12. GST invoicing per tenant

Closes F-12.

- Tenant tax profile: GSTIN, legal name, state, invoice prefix.
- `invoice_counters(tenant_id, fiscal_year, next_number)` with a row lock, replacing the
  global `payment_receipt_counters`.
- Place-of-supply logic: CGST + SGST within the state, IGST across states; rates from
  configuration, not constants.
- Credit notes as their own numbered document series, issued on refund.
- Accountant review before taking money in India.

## Sections added for the rural Assam segment

Added 22 December 2026 for [assam-go-to-market.md](assam-go-to-market.md). Gap ids are in
[findings.md](findings.md#product-and-commercial-gaps).

## 13. Localisation

Closes G-08. **ADR needed.**

- **Today:** No translation framework in any app. UI strings are hard-coded in English.
- **Target:** `next-intl` in web and admin (App Router support), `i18next` in the mobile app,
  sharing one message catalogue per language in `packages/`.
- **Order:** learner storefront and checkout first (Assamese, English), then the tenant admin
  screens teachers use daily, then Bengali and Hindi. The console stays English.
- **Content:** tenant content stays as the tenant writes it; the existing
  `multi_language_enabled` flag covers multi-language course content later.
- **Fonts and input:** an Assamese-capable font (Noto Sans Bengali covers the script) and
  testing on low-end Android keyboards.
- **Emails, WhatsApp templates and invoices** need translated templates; WhatsApp templates
  need Meta approval per language.

## 14. Platform-collected payments and payouts

Closes G-01. **ADR needed** (amends [ADR 0007](../adr/0007-byo-gateway-per-tenant.md)).

- **Today:** each tenant connects its own gateway; the platform never touches learner money.
- **Target:** two payment modes per tenant:
  - `BYO_GATEWAY` (today's behaviour) for institutes with their own account.
  - `PLATFORM_COLLECTED` for teachers without one: checkout runs on the platform's Razorpay
    account using Razorpay Route (or Stripe Connect), splitting each payment between the
    teacher's linked account and the platform fee at capture.
- **Onboarding:** teacher KYC through the provider's linked-account flow; the tenant cannot
  publish paid products until KYC is approved.
- **Ledger:** `payout_accounts`, `ledger_entries` (sale, fee, refund, adjustment) and
  `payouts` tables; payouts settle on the provider's schedule. The platform never holds
  funds in its own bank account.
- **Refunds:** reverse the transfer and the fee through the outbox (§4).
- **Invoicing:** decide with the accountant who issues the learner invoice in this mode, and
  how TDS or TCS rules apply (not verified).

## 15. Offline fees and hybrid coaching

Closes G-09 and G-11.

- **Offline fees:** staff record a payment received in cash or by direct UPI against a
  member and product. It grants the entitlement like an online order, with
  `payment_method = OFFLINE_CASH | OFFLINE_UPI`, a receipt sent on WhatsApp, and an audit
  trail. Instalment plans: a schedule of dues per enrollment with reminders through the
  outbox; access can pause when a due is missed, at the tenant's choice.
- **Attendance:** per batch session (shares the sessions table with live classes, §11),
  marked by the teacher on a phone or captured automatically for live classes.
- **Timetable:** batch sessions shown as a weekly view to learners and parents.
- **Parents:** a guardian contact per learner, with consent recorded (DPDP); WhatsApp
  updates for attendance, test results and fee dues.

## 16. Leads and the marketing service

Closes G-12. Uses the add-ons catalogue in the console.

- **Leads:** a `leads` table per tenant (source, UTM fields, contact, consent, stage, owner)
  fed by storefront forms (member forms exist), WhatsApp inbound messages through the
  gateway webhooks, and Meta lead ads (webhook or periodic sync).
- **Pipeline:** stages from new to contacted, demo, enrolled, lost. Enrollment links a lead to
  a member so cost per enrollment can be reported.
- **Attribution:** capture UTM parameters and click ids at first visit and carry them to the
  lead and the order.
- **Client report:** monthly leads, cost per lead (ad spend entered by the marketing team or
  pulled later from the ad APIs), enrollments and revenue.
- **Requests:** a simple ticket per campaign between the tenant and the marketing team, with
  asset uploads and approval.
- **Grow add-on:** an add-on in the catalogue that enables these screens and the service.
- **Stage 2:** Google Business Profile, social post scheduling and WhatsApp broadcasts. Stage
  3 (self-serve ads) only after demand is proven.
- **Constraint:** no targeting or tracking directed at children (DPDP); ad audiences are
  parents and adults.

## 17. Low-bandwidth delivery

Closes G-10.

- Confirm euron-video-system produces a 240p or 360p rendition and that the player starts on
  the lowest one on slow connections.
- Free plans default to unlisted YouTube video, which handles low bandwidth and costs nothing.
- An installable, offline-capable storefront (web app manifest and service worker) caching
  the shell, schedule and notes.
- Page weight budgets for storefront templates, checked in CI.
- Mobile app offline downloads stay in v1.

## 18. INFODIQE website and growth loops

Closes G-02.

- A separate marketing site for INFODIQE (its own Next.js app or a page set on the platform's
  own tenant, which reuses the page builder).
- Funnel events in PostHog: visit, signup, site published, first enrollment, paid plan.
- "Powered by INFODIQE" badge on free-plan storefronts, linking to the site with a referral
  code; removable on paid plans through an entitlement.
- Referral codes for teachers, credited on the referred tenant's first payment.
- Lifecycle emails and WhatsApp messages: trial nurture, setup reminders, win-back.

## 19. Assisted onboarding

Closes G-13.

- A console action to act on behalf of a tenant, only with the tenant's recorded consent,
  time-limited, and written to the audit log on both sides.
- In-app guided tours for the first course, the first batch and the first payment.
- Links from each admin screen to a short Assamese tutorial video.

## 20. VPS deployment for the pilot

Closes G-14. The AWS Terraform stays the target for open sales.

- **Servers:** one application VPS (APIs, Next.js apps, Postgres, Redis, workers) and one
  video VPS for euron-video-system transcoding, which is CPU-heavy. The WhatsApp gateway on
  the application VPS or its own.
- **Compose:** a production file based on [deploy/compose/](../../deploy/compose), without
  the provider stubs and temporary storage, using the images from
  [infra/docker/](../../infra/docker). Secrets in an env file outside the repo.
- **Edge:** Caddy as reverse proxy with automatic TLS; on-demand TLS for tenant custom
  domains, restricted by an `ask` endpoint that checks the domain is verified. Cloudflare in
  front for DNS and WAF.
- **Storage and email:** S3 or Cloudflare R2 through `AWS_ENDPOINT_URL`; SES for email.
- **Data:** Postgres nightly dumps and WAL archiving to off-server storage, a tested restore;
  Redis with AOF persistence.
- **Operations:** `/health/ready`, Sentry, uptime checks, log rotation, firewall and SSH
  hardening, unattended security updates.
- **Limit:** a single VPS is a single point of failure. Acceptable for the pilot; move to
  managed Postgres or AWS before open sales.
