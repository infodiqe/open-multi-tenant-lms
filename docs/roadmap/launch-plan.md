# Launch plan: multi-tenant LMS, mobile app and WhatsApp

First written 16 December 2026. Estimates revised by the
[review](review-and-signoff.md) on 17 December 2026, and re-scoped on 22 December 2026 for
the target segment: institutes, coaching institutes and individual teachers in rural Assam
([assam-go-to-market.md](assam-go-to-market.md)). The product is branded **INFODIQE LMS**.

## Summary

The full scope for the rural Assam segment takes an estimated **90–130 engineer-weeks plus
6–8 designer-weeks** (67–94 for the original plan, plus 27–42 for the segment and commercial
basics, minus 4–6 deferred). With 6 engineers, 1 designer and 1 QA, full public launch lands
about **week 30–36** (about week 36–42 with 5 engineers).

Clients come earlier: a free **pilot with 5–10 teachers and institutes in one district in
weeks 7–10**, selling the paid marketing service from day one, and **paid platform plans
around weeks 18–24**. See [Sequence](#sequence).

The codebase is a strong start: multi-tenancy, entitlements, page templates and theming,
per-tenant payment gateways, encrypted video, SES email, AWS Terraform, sitemaps and
analytics already exist. The work is mostly in five places:

1. **Security and payments.** See [findings.md](findings.md).
2. **Custom domains.** Per-domain manual certificates do not scale; the Cloudflare for SaaS
   integration exists but has no edge in front of it.
3. **Mobile app.** The open-source app targets the single-tenant `euron-open-lms` API. The
   multi-tenant learner API lacks devices, offline licences, push, refresh-token sessions,
   and the app lacks test series and books.
4. **WhatsApp.** The gateway works as an inbox, but v0.1 has no send API or outbound webhooks.
5. **Euron-style features.** Subscriptions exist. Live classes and a learner AI assistant do not.
6. **The rural Assam segment.** Assamese UI, platform-collected UPI with payouts, offline fee
   recording, low-bandwidth delivery, hybrid-coaching features, a lead inbox for the managed
   marketing service, assisted onboarding, and INFODIQE's own website. See
   [findings.md](findings.md#product-and-commercial-gaps) (G-01 to G-14).

Estimates come from reading the code, not measurement. Add 20–30% contingency: the adopted
codebases are 1–2 months old with no outside maintainers.

## Applications and services at launch

### Self-hosted applications (all MIT)

| Application | Role at launch | State |
| --- | --- | --- |
| [euron-open-multi-tenant-lms](https://github.com/euron-sde-team/euron-open-multi-tenant-lms) (this repo) | Operator console, tenant admin, learner storefronts and three APIs | Main codebase; needs the changes below |
| [euron-video-system](https://github.com/euron-sde-team/euron-video-system) | Transcoding and encrypted HLS | Integrated; needs tenant ownership in the LMS |
| [euron-open-lms-mobile-application](https://github.com/euron-sde-team/euron-open-lms-mobile-application) | Android (then iOS) learner app | Fork; rebuild its data layer for the multi-tenant API |
| [euron-open-whatsapp-gateway](https://github.com/euron-sde-team/euron-open-whatsapp-gateway) | WhatsApp inbox, templates, consent, campaigns | Works as an inbox; needs a send API and outbound webhooks |
| [uptime-monitor](https://github.com/euron-sde-team/uptime-monitor) | Uptime checks on services and tenant domains | Ready |

### Third-party services

| Service | Used for |
| --- | --- |
| AWS: ECS, RDS Postgres, ElastiCache Redis, S3, CloudFront, SES, KMS, WAF, ACM, Route 53 | Hosting. The Terraform already targets these |
| Cloudflare for SaaS | TLS and routing for tenant custom domains |
| Razorpay and Stripe | Learner payments on each tenant's own account; platform billing |
| Meta WhatsApp Business Platform (Cloud API) | Messaging. Needs a verified business, and Tech Provider status for tenant-owned numbers |
| Firebase Cloud Messaging, plus an APNs key | Mobile push |
| Apple Developer Program, Google Play Console | App distribution |
| Zoom or Google Meet (LiveKit later) | Live cohort classes |
| Sentry (plus an OpenTelemetry backend) | Error tracking and tracing |
| PostHog | Product analytics. Already in admin-api |
| An OpenAI-compatible LLM provider | AI course authoring (exists); learner assistant later |
| An SMS provider (MSG91 or Twilio) | One-time code fallback |

### Not needed at launch

- **euron-open-email-engine** duplicates the SES engine in this repo. Add it only for
  marketing drip campaigns.
- **euron-open-supportdesk, euron-open-crm, euron-open-codejudge,
  euron-open-social-network, euron-open-ai-chat** are post-launch candidates, each adopted
  on demand. Each brings its own database, logins and running cost.

## Workstreams

Design detail for each is in [architecture-improvements.md](architecture-improvements.md).

| # | Workstream | Revised effort (eng-weeks) | Needed for |
| --- | --- | --- | --- |
| 1 | Security hardening | 10–13 | Any paid launch |
| 2 | Payments and reliability | 6–8 | Any paid launch |
| 3 | Custom domains, DNS and TLS | 2–3 | Tenant storefronts |
| 4 | Tenant public websites | 1.5–3 | Tenant storefronts |
| 5 | UI and UX overhaul | 4–6, plus 6–8 designer-weeks | Pilot |
| 6 | Live cohort classes | 4–6 | Beachhead segment |
| 7 | Mobile app | 20.5–28 | Public launch |
| 8 | WhatsApp integration | 7–10, plus 2–6 weeks of Meta approvals | Pilot |
| 9 | Infrastructure and operations | 4–6 | Pilot |
| 10 | QA, penetration test and pilot | 6–8, plus an external test | Public launch |
| 11 | DPDP compliance | 2–3 | Public launch |
| 12 | Localisation: Assamese first (G-08) | 4–6, plus translation | Paid plans |
| 13 | Platform-collected UPI and payouts (G-01) | 4–6 | Paid plans |
| 14 | Offline fees and hybrid coaching (G-09, G-11) | 5–7 | Paid plans, launch |
| 15 | Low-bandwidth delivery (G-10) | 2–3 | Paid plans |
| 16 | Marketing service Stage 1 and assisted onboarding (G-12, G-13) | 5–8 | Pilot |
| 17 | INFODIQE website, growth loops, rebrand, abuse, support (G-02, G-04, G-05, G-07) | 7–12 | Pilot, paid plans |
| | Deferred: iOS, white-label apps (from workstream 7) | −4–6 | |
| | **Total** | **90–130, plus 6–8 designer-weeks** | |

A learner AI assistant, comparable to Euron's EURI Chat, adds 4–6 weeks after launch.
Creator tools (G-03) and marketing Stage 2 (6–8 weeks) come after launch as well.
Workstreams 12–17 are designed in
[architecture-improvements.md §13–20](architecture-improvements.md#13-localisation).

### 1. Security hardening

Findings F-01 to F-05, F-09 to F-11, F-13, F-16 to F-18. Phase 0 tickets in
[phase-0-backlog.md](phase-0-backlog.md).

### 2. Payments and reliability

Outbox, refunds, mandatory webhook secrets, Stripe reconciliation, per-tenant GST invoice
series with IGST and credit notes (F-06 to F-08, F-12, F-21).

### 3. Custom domains, DNS and TLS

Cloudflare for SaaS in front of the ALB; the existing domain service and tenant admin
screen; tenant resolution from the verified host; per-host cookies; CORS per verified
domain; platform DNS (Route 53, wildcard certificate, CAA, SPF, DKIM, DMARC).

### 4. Tenant public websites

Already present: 58 page templates, 43 theme presets, 131 section types, a page builder,
per-tenant sitemaps, `robots.txt`, `llms.txt`, JSON-LD and GA4, GTM and Meta Pixel. Add a
blog, polish templates, per-tenant canonical URLs on custom domains, a cookie-consent banner,
lead capture into WhatsApp opt-in and email lists, and Core Web Vitals work.

### 5. UI and UX overhaul

Design audit of all three apps; one design system shared by web, admin and mobile (the app
already shares tokens); tenant onboarding to a live storefront in under 30 minutes; learner
flows (discovery, checkout, My Learning, classroom, cohort schedule, certificates);
responsive layouts and WCAG 2.1 AA (axe tests exist).

### 6. Live cohort classes

Sessions inside batches, Zoom or Meet with attendance, recordings into EVS, reminders by
email, WhatsApp and push, ICS invites. Held until the beachhead is confirmed.

### 7. Mobile app

| Part | Effort (weeks) |
| --- | --- |
| Scoped server API (`/mobile/v1`) | 9–11 |
| App multi-tenancy: fork, client rewiring, academy selection | 5–7 |
| Test series and books in the app | 3–5 |
| Push through FCM, triggered by the outbox | 1.5–2 |
| Store release: listings, privacy labels, review rounds, Maestro tests | 2–3 |

Android first. v1 keeps offline downloads and drops lecture Q&A, two-factor sign-in and
notes. Each white-label tenant app after the first adds about 0.5–1 week.

### 8. WhatsApp integration

Gateway send API and signed outbound webhooks; LMS-to-gateway tenant mapping; single sign-on
into the inbox; outbox-driven templates (one-time codes, receipts, class reminders,
certificates, abandoned carts); learner context in the inbox; opt-in at sign-up and checkout.
Meta verification, display-name and template approval, and App Review for Embedded Signup run
in parallel on the calendar.

### 9. Infrastructure and operations

Staging and production; CI/CD with migrations; PITR backups with a tested restore;
`/health/ready`; Sentry, tracing, alerts and uptime checks; deploy euron-video-system and the
gateway on their own databases and Redis; load tests on checkout, playback and live-class
start; runbooks and on-call; Terraform remote state.

### 10. QA, penetration test and pilot

Regression and end-to-end tests across web, admin, mobile and WhatsApp; an external
penetration test focused on tenant isolation and payments; a 3–4 week pilot with 2–3 friendly
academies before public launch.

### 11. DPDP compliance

Data export and deletion requests, verifiable parental consent for minors, retention
schedules, consent records.

## Sequence

Assumes the team starts on 4 January 2027.

1. **Phase 0, weeks 1–6:** security, payments foundation, Next.js upgrade, video isolation,
   observability, CI, plus pilot readiness: VPS deployment, rebrand, lead inbox, assisted
   onboarding. See [phase-0-backlog.md](phase-0-backlog.md).
2. **Gate:** the conditions in
   [review-and-signoff.md](review-and-signoff.md#22-december-2026-target-segment-decided).
3. **Pilot, weeks 7–10:** 5–10 teachers and institutes in one district on a VPS, platform fee
   waived for 3 months. Learners pay teachers directly; teachers enrol them in the app. The
   Grow marketing service is sold from day one.
4. **Phase 1, about weeks 7–24:** platform-collected UPI, offline fees, Assamese storefront,
   low-bandwidth delivery, WhatsApp, GST invoicing, DPDP, INFODIQE website and growth loops.
   **Paid platform plans** open around weeks 18–24.
5. **Phase 2:** Android app (low-end devices, Assamese), live classes, hybrid coaching,
   QA, penetration test, move from VPS to managed Postgres or AWS.
6. **Full public launch** about week 30–36 with 6 engineers.

Web-first is the fallback if the mobile track slips.

## Decisions needed

| Decision | Options | Recommendation |
| --- | --- | --- |
| Business model | Platform sold to academies, or own single-brand academy | **Decided 22 December 2026:** a platform for institutes and individual teachers in rural Assam |
| Pilot hosting | VPS or AWS | **VPS for the pilot** (G-14); managed Postgres or AWS before open sales |
| Payment modes | Bring-your-own gateway only, or also platform-collected with payouts | Both: BYO for institutes, platform-collected for teachers (G-01) |
| Mobile distribution | One platform app with academy selection, or a white-label app per tenant | One platform Android app first; white-label deferred. Apple guideline 4.2.6 expects template apps to be published from the client's own developer account |
| WhatsApp number ownership | One platform number, or each tenant's own account | Platform number for pilots; tenant-owned through Embedded Signup after Tech Provider approval |
| Custom domain TLS | Cloudflare for SaaS, ALB certificates per tenant, or on-demand TLS with Caddy | Cloudflare for SaaS; already partly coded |
| Live class provider | Zoom, Google Meet, or self-hosted LiveKit | Zoom or Meet for launch; LiveKit later |
| In-app payments | iOS: none, web link, or Apple IAP. Android: Razorpay or Google Play Billing | Android first; legal review of current store rules for digital courses in India before release |
| AI assistant at launch | At launch, or after | After launch |

## Risks and assumptions

- **Ownership.** The adopted repos were published October–December 2026 with 2–36 commits
  each. Your team maintains every one it adopts. Plan about 2 weeks of ramp-up.
- **Meta timelines.** Verification, template approval and App Review take 2–6 weeks outside
  your control. Start in week 1.
- **App store review.** Payment flows and white-label apps are common rejection reasons.
  Allow two review rounds.
- **Compliance.** DPDP Act 2023 obligations apply from about May 2027. Tenants are merchants
  on their own gateways (ADR 0007), but platform terms, privacy policy and GST still need
  legal and tax review.
- **Single provider for domains.** Cloudflare for SaaS puts every tenant domain behind one
  provider. Keep the ALB certificate path documented as a fallback.
- **Segment unproven.** Demand and ability to pay in rural Assam are not yet validated; see
  [assam-go-to-market.md](assam-go-to-market.md#is-the-business-proven).
- **Assumptions.** Rural Assam is the first market. Team: 6 engineers (2 backend, 1 web
  frontend, 1 React Native, 1 DevOps or backend, 1 full-stack for segment features),
  1 designer, 1 QA, plus field staff in Assam for onboarding and sales.
- **Euron comparison** is based only on the public homepage at [euron.one](https://euron.one),
  read 16 December 2026.
