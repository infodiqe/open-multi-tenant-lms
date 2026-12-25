# Review and sign-off

Review date: 17 December 2026. Reviewed as market strategist, domain expert, chief technical
architect and CTO, against the code in this repository and the euron-sde-team repos it
would adopt.

## Decision

**Conditional go.** Start Phase 0, foundation hardening, now. Hold the full build until the
six conditions below are cleared, about 4–6 weeks from the review date. The plan is
technically sound, but it is under-scoped by about 20% and aimed at the wrong market
position.

| Area | Decision | Reason |
| --- | --- | --- |
| Phase 0: security, payments, Next.js upgrade, video isolation, observability, CI | **Go now** | Required under any strategy. Every gap is confirmed in code. The build is healthy: typecheck, lint and 155 unit tests pass |
| Custom domains and tenant websites | **Go after Phase 0** | More is already built than the plan assumed. Effort roughly halves |
| WhatsApp integration | **Go, re-estimated** | The gateway has idempotent template sends, but the LMS has no WhatsApp code. 7–10 weeks, not 5–7 |
| Mobile app | **Hold until scope is fixed** | The full server API is 15–20 weeks, not 7–10. A scoped, Android-first v1 that includes test series is the right cut |
| Live cohort classes | **Hold until the market is confirmed** | Table stakes for the recommended segment, but the provider choice depends on it |
| Learner AI assistant | **Defer** | Not a buying reason for the beachhead segment. 4–6 weeks when it comes |

The revised total is **67–94 engineer-weeks plus 6–8 designer-weeks**, up from 55–80. With
5 engineers, public launch moves from week 22 to about **week 26–28**. A sixth engineer on
the mobile track brings it to about week 23–24.

The biggest open question is not technical. The plan copies Euron, a single-brand academy
selling to students. This codebase is a platform that sells to academies. Those are
different businesses. Decide which one you are building before the full build starts.

## Market and domain review

The white-label academy market in India is crowded and prices are falling, so this platform
cannot win on features. It can win on margin and data ownership with mid-size test-prep and
skilling institutes.

### Competition

Indian incumbents already sell everything this plan builds: a branded app, live classes,
WhatsApp, a custom domain, DRM and test series.

| Platform | Focus | Published pricing (read December 2026) |
| --- | --- | --- |
| [Graphy](https://graphy.com/pricing) | Creator and academy storefronts | ₹24,999–99,999 a year, plus 5–10% of sales |
| [Exly](https://exlyapp.com/pricing) | Creator commerce, WhatsApp automation | Free at 10%; ₹30k–1.08L a year at 3–6%; app add-on ₹60k a year |
| [TagMango](https://tagmango.com/pricing) | Creators and communities | Free at 10%; ₹5k–35k a month at 0–5.5%; branded apps ₹74,999 one-time |
| [Learnyst](https://www.learnyst.com/pricing) | Test-prep academies, DRM, test series | Tiered monthly plans; currency not shown |
| [Classplus](https://classplusapp.com/) | Coaching institute apps | Not published. Reported at ₹13k–50k plus 15% commission ([Inc42](https://inc42.com/features/from-enabler-to-aggregator-classplus-flips-its-edtech-playbook/)) |
| [Teachable](https://www.teachable.com/pricing), [Kajabi](https://kajabi.com/pricing) | Global creators | $29–399 a month |

Vendor prices change and several pages were internally inconsistent. Re-check before using
them in a pitch. Thinkific, Edmingle and Euron pricing could not be verified.

### Market signals

- Edtech funding in India fell from about $4.3B in 2021 to $214M in January–August 2026
  ([Tracxn via Entrepreneur India](https://india.entrepreneur.com/business-news/indias-edtech-sector-moves-from-funding-led-growth-to-model-led-consolidation-tracxn)).
  Plan to reach revenue on the seed round.
- Test prep, online and offline, is about $14.8B in FY26, projected at $23–26B by FY30
  (Redseer, via [indiantelevision](https://indiantelevision.com/mam/indias-test-prep-market-set-to-reach-26-billion-by-fy30/);
  a secondary source).
- Classplus earned only about 35% of FY24 revenue from institute software and has moved
  toward selling to students directly ([Inc42](https://inc42.com/features/from-enabler-to-aggregator-classplus-flips-its-edtech-playbook/)).
  Pure institute software is hard to scale profitably.

### Beachhead and positioning

**Beachhead: mid-size test-prep and professional-skilling institutes with about
1,000–20,000 learners.** They have outgrown free tiers, commission hurts them, piracy is a
real cost and they need test series. Avoid solo creators, where incumbents are strong and
churn is high. A second segment is institute groups running several brands, where
multi-tenancy is a real advantage.

**Positioning: your academy, your data, your margin.**

- A flat fee with 0% commission. The institute keeps its own Razorpay account, which the
  code already supports ([ADR 0007](../adr/0007-byo-gateway-per-tenant.md)).
- A dedicated or self-hosted option with full data export.
- Encrypted video plus a test-series engine. Both already exist.
- AI course and question authoring as the time saver. It already exists.
- A consent toolkit for India's DPDP Act, including parental consent. Most test-prep
  learners are minors, and the main DPDP obligations apply from about May 2027
  ([Bar & Bench](https://www.barandbench.com/view-point/meity-notifies-final-digital-personal-data-protection-rules-2025)).

### What this changes in the plan

- **Test series and books must be in the mobile app's first version.** The open-source app
  has neither. Adding them is 3–5 weeks.
- **Android first.** The segment buys Android apps, and incumbents treat iOS as an add-on.
  That avoids Apple guideline 4.2.6 at launch.
- **The learner AI assistant moves after launch.**
- **Live classes stay**, as table stakes. A Zoom integration is enough for launch.
- **Euron is a reference for the learner experience, not the business model.** Its homepage
  shows a single-brand academy with live cohorts, an AI assistant and one subscription per
  student. Nothing else about it was verified.

## Architecture and CTO review

The codebase is a sound foundation with real, fixable gaps. It builds cleanly, its gaps are
documented honestly in [../architecture/security.md](../architecture/security.md#known-gaps),
and more of the storefront exists than the plan assumed.

### Build health (run locally on 17 December 2026)

| Check | Result |
| --- | --- |
| `pnpm install --frozen-lockfile` | Pass |
| Typecheck | Pass, 21 of 21 packages |
| Lint | 0 errors, about 100 warnings |
| Unit tests | Pass, 155 (admin-api 104, learner-api 29, stubs 19, console 3) |
| Integration (13 suites) and end-to-end (3 specs) | **Not run.** They need Docker |

Test coverage is thin: 35 test files and one frontend test. CI
([.github/workflows/checks.yml](../../.github/workflows/checks.yml)) runs lint, types, unit,
build, integration and Terraform validation. Security scans, image builds and end-to-end
tests are written in [.github/workflows-full/](../../.github/workflows-full) but not switched on.

### Findings the plan missed

Full detail, evidence and fixes are in [findings.md](findings.md).

1. **Critical, F-01: outdated Next.js.** Web and admin pin `next` 14.1.0 and both use
   middleware. Versions before 14.2.25 have a publicly disclosed middleware-bypass
   vulnerability. Upgrade in week 1.
2. **High, F-05: cross-tenant video access.** Every tenant admin sees the entire EVS video
   library and can attach any id that passes a format check. euron-video-system is
   single-organisation by design and the LMS cannot upload to it. 2.5–3.5 weeks.
3. **High, F-12: GST invoicing is not per tenant.** IGST is a constant, the receipt counter
   is global per fiscal year, and there are no credit notes.
4. **High, F-15: no error tracking or tracing.** Logs go only to CloudWatch.

### Plan claims checked against the code

| Claim | Verdict |
| --- | --- |
| Security gaps: browser-stored tokens, weak one-time codes, trusted tenant header, single encryption key, routes missing tenant checks | Confirmed. The storefront's server rendering also trusts client host headers, a cache-poisoning risk behind a CDN |
| Payment gaps: no outbox, no refund handling, webhook secret fallback, no Stripe reconciliation | Confirmed. All are documented in [../architecture/payments-and-currency.md](../architecture/payments-and-currency.md) |
| Custom domains need building | Partly wrong. Cloudflare for SaaS custom hostnames, apex and `www` handling, DNS instructions and verification are coded in admin-api. Only the edge infrastructure is missing |
| Tenant websites need 4–6 weeks | Wrong premise. 58 page templates, 43 theme presets, 131 section types, a page builder, per-tenant sitemaps and GA4, GTM and Meta Pixel exist. A blog is missing |
| Live classes are absent | Confirmed. Batches are dated cohorts with enrollment windows, with no sessions |
| Mobile API is 7–10 weeks | Low. About 30% of the app's 80 endpoints map directly, 40% need adapters and 30% are new. Full parity is 15–20 weeks; a scoped v1 is 9–11 |
| WhatsApp is 5–7 weeks | Low. The gateway has no send API or outbound webhooks, and the LMS has no WhatsApp code. 7–10 weeks |

### Architecture risks to manage, not blockers

- **Tenant isolation is enforced only in application code.** `tenant_id` filters on 128 of
  167 tables and no Postgres row-level security. Add RLS as a second layer within the first
  year and extend the cross-tenant tests now. See
  [architecture-improvements.md](architecture-improvements.md#9-row-level-security-as-a-second-layer).
- **Every adopted repo is single-author code a few weeks old.** All 64 euron-sde-team repos
  were created October–December 2026 with 2–36 commits each. They have good docs and tests
  but no production history. Your team owns them from day one.
- **Large files** (several over 3,000 lines, such as
  [apps/console/src/app/(admin)/tenants/[id]/page.tsx](../../apps/console/src/app/%28admin%29/tenants/%5Bid%5D/page.tsx)
  and [apps/admin-api/src/repositories/analytics.repository.ts](../../apps/admin-api/src/repositories/analytics.repository.ts))
  and helpers duplicated across the three APIs will slow onboarding. Refactor as you touch
  them, not as a project.
- **Three stacks to run:** the LMS, euron-video-system and the WhatsApp gateway, each with
  its own Postgres and Redis. Budget infrastructure cost and on-call for all three.

## Revised estimates

| Workstream | Plan (eng-weeks) | Revised (eng-weeks) | What changed |
| --- | --- | --- | --- |
| Security hardening | 8–11 | 10–13 | Adds the Next.js upgrade, video uploads and ownership checks through the LMS |
| Payments and reliability | 5–7 | 6–8 | Adds per-tenant GST invoice series, IGST and credit notes |
| Custom domains and DNS | 3–5 | 2–3 | Cloudflare for SaaS integration already coded |
| Tenant public websites | 4–6 | 1.5–3 | Templates, builder, SEO and pixels exist. Adds a blog |
| UI and UX | 4–6 | 4–6 | No change. Plus 6–8 designer-weeks |
| Live cohort classes | 4–6 | 4–6 | No change |
| Mobile app | 15–20 | 20.5–28 | Scoped server API 9–11; app multi-tenancy 5–7; test series and books in the app 3–5; push 1.5–2; store release 2–3 |
| WhatsApp integration | 5–7 | 7–10 | Send API, outbound webhooks, single sign-on and all LMS-side work |
| Infrastructure and operations | 3–5 | 4–6 | Adds Sentry and tracing, security CI and the Terraform state backend |
| QA, penetration test and pilot | 4–6 | 6–8 | Adds test coverage for checkout, auth and tenant isolation |
| DPDP compliance | n/a | 2–3 | New: data export and deletion, parental consent, retention |
| **Total** | **55–80** | **67–94** | |

The mobile scope assumes v1 keeps offline downloads and drops lecture Q&A, two-factor
sign-in and notes. Each white-label tenant app after the first adds about 0.5–1 week.

## Conditions to clear before the full build

Phase 0 starts now and runs about 6 weeks. Its scope is in
[phase-0-backlog.md](phase-0-backlog.md).

- [ ] **Business model decided.** Either a platform sold to academies, which this plan
      assumes, or your own single-brand academy like Euron. Your own academy would cut custom
      domains, tenant onboarding and white-label work, but needs a content and marketing plan
      instead.
- [ ] **Beachhead validated.** 10–15 interviews with test-prep or skilling institutes, and at
      least 3 signed pilot commitments at a flat-fee price.
- [ ] **Mobile v1 scope signed off.** Android first, with test series and books, and with or
      without offline downloads.
- [ ] **Team in place.** 5–6 engineers including one React Native engineer, plus 1 designer
      and 1 QA. One named owner for each forked repo.
- [ ] **External processes started.** Meta business verification, Apple and Google developer
      accounts, and an external penetration test booked.
- [ ] **Legal and tax review done.** Google Play billing rules for digital courses, DPDP
      obligations, data processing agreements with tenants, platform terms, and per-tenant
      GST invoicing.

**Phase 0 is complete when** every critical and high finding in [findings.md](findings.md)
is closed and verified, refunds revoke access automatically, and no tenant can see another
tenant's videos or data in the isolation tests.

## Sources

- This repository, including [../architecture/security.md](../architecture/security.md),
  [../architecture/payments-and-currency.md](../architecture/payments-and-currency.md),
  [../architecture/video.md](../architecture/video.md) and
  [../guides/deploy-aws.md](../guides/deploy-aws.md).
- Repos reviewed (read only, no scripts run):
  [euron-open-lms-mobile-application](https://github.com/euron-sde-team/euron-open-lms-mobile-application),
  [euron-open-whatsapp-gateway](https://github.com/euron-sde-team/euron-open-whatsapp-gateway),
  [euron-video-system](https://github.com/euron-sde-team/euron-video-system).
- [Google Play: alternative billing in India](https://support.google.com/googleplay/android-developer/answer/13306652)
- [Meta: WhatsApp Business Platform pricing](https://developers.facebook.com/docs/whatsapp/pricing)
- [Euron homepage](https://euron.one), read 16 December 2026.
- Competitor and market sources are linked inline above.

## Updates after sign-off

This record is not edited. Later decisions are added here, newest last.

### 18 December 2026: commercial readiness

A product review found seven commercial gaps (G-01 to G-07), including that individual
teachers cannot take payments without platform-collected payouts and that INFODIQE has no
website of its own. See [commercial-readiness.md](commercial-readiness.md).

### 22 December 2026: target segment decided

The founders chose **education institutes, coaching institutes and individual teachers in
rural Assam**, with assisted onboarding and a paid managed digital-marketing service. This
supersedes the mid-size test-prep beachhead above. See
[assam-go-to-market.md](assam-go-to-market.md).

Effect on this sign-off:

- **Phase 0 stays a go**, with a pilot-readiness track added
  ([phase-0-backlog.md](phase-0-backlog.md#track-e-pilot-readiness)).
- **Hosting for the pilot:** a VPS, not AWS (G-14). Move to managed Postgres or AWS before
  open sales.
- **Revised total:** about 90–130 engineer-weeks. Full-scope public launch about week 30–36
  with 6 engineers.
- **Live classes** are no longer on hold. **iOS, white-label apps and the learner AI
  assistant** are deferred.
- **Conditions now:**
  - [x] Business model: a platform sold to institutes and teachers.
  - [ ] Segment validated: 20–30 field interviews in 2–3 districts and 5–10 pilot teachers
        or institutes recruited (replaces the 10–15 interviews and 3 pilots).
  - [ ] Mobile v1 scope signed off: Android, low-end devices, Assamese.
  - [ ] Team in place, including someone in Assam for onboarding and field sales.
  - [ ] External processes started, plus the INFODIQE trademark search.
  - [ ] Legal and tax review, adding: payment-aggregator and TDS rules for payouts, ad rules
        for coaching and for minors, tax treatment of the marketing service.
