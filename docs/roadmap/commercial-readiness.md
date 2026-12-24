# Commercial readiness

Review date: 18 December 2026, as chief product strategist. Question: once the launch plan
is built, can INFODIQE LMS be sold commercially, to institutes and to individual teachers,
and can it market itself?

**Answer:** Institutes, yes, once the roadmap and a small set of commercial basics are done.
Individual teachers, no, until the platform can collect payments for them and pay them out.
The target segment was settled on 22 December 2026; see
[assam-go-to-market.md](assam-go-to-market.md), which builds on this page.

Gap ids (G-xx) are tracked in [findings.md](findings.md#product-and-commercial-gaps).

## What already works commercially

Confirmed in the code:

- **Self-serve signup.** `/start` in the tenant admin
  ([apps/admin/src/app/(auth)/start/page.tsx](../../apps/admin/src/app/%28auth%29/start/page.tsx))
  leads to an onboarding quiz that creates the tenant. AI picks a template and builds the
  first site (`academy-pick-ai.service.ts`, `lib/creator-intent/`).
- **Charging tenants.** Plans are sold through the operator's own Razorpay or Stripe
  subscriptions, with trials (`TRIALING`), dunning, a grace period and automatic suspension
  ([payments-and-currency.md §7](../architecture/payments-and-currency.md)).
- **Packaging.** Plans, plan versions, add-ons, entitlements and usage limits are managed in
  the operator console.
- **Storefronts.** Coupons, 58 templates, custom domains, per-tenant SEO, GA4, GTM and Meta
  Pixel.
- **Teaching.** Courses, batches, test series, certificates, encrypted video, YouTube video
  links and AI course authoring.

## Gaps

### G-01 Teachers without a payment account cannot take payments (blocker, 4–6 weeks)

Every tenant must bring its own Razorpay or Stripe account
([ADR 0007](../adr/0007-byo-gateway-per-tenant.md)). Most individual teachers have no
business payment account, KYC or GST registration. Creator platforms solve this by
collecting the payment and paying the teacher out.

- Platform-collected payments with split payouts through Razorpay Route or Stripe Connect.
- KYC onboarding for teachers, a platform-fee ledger, a payout schedule, clawback on refunds.
- Keep bring-your-own gateway as an option for institutes.
- Never hold teachers' money in the company's own account. Use the licensed provider's
  split-payment product. Have a lawyer confirm the RBI payment-aggregator rules and the
  e-commerce TDS rules for this model (not verified).

Design: [architecture-improvements.md §14](architecture-improvements.md#14-platform-collected-payments-and-payouts).

### G-02 INFODIQE has no website or growth engine of its own (blocker, 4–6 weeks plus content)

There is no platform marketing site in the repo: `web` serves tenant storefronts and
`console` is the operator back office.

- Website: pricing, features, template gallery, comparison pages, blog, case studies, SEO
  with schema markup.
- Signup funnel tracking: visit, signup, site published, first sale, paid plan. PostHog is
  already in admin-api.
- Growth loops: a "Powered by INFODIQE" badge on free-tier storefronts, a referral
  programme for teachers, trial nurture and win-back emails.
- A public showcase of storefronts.

### G-03 Creator tools (later; 6–10 weeks for the first four)

Coupons and checkout exist. Cart analytics exist, but abandoned carts trigger no recovery.
Missing: digital downloads, 1:1 bookings, webinars, email broadcasts and drips,
abandoned-cart recovery, upsells and order bumps, community, link-in-bio, affiliates.

For the Assam segment most of these are deferred. Abandoned-cart recovery and broadcasts
come through WhatsApp; see [assam-go-to-market.md](assam-go-to-market.md).

### G-04 Rebrand to INFODIQE (1–2 weeks)

About 21 files in the apps, plus docs, emails, package names and store listings, still say
"Euron". The MIT licence allows a rebrand but the original copyright notice must stay. Run a
trademark search on "INFODIQE" before spending on marketing (availability not verified).

### G-05 Abuse and content risk (1–2 weeks plus policy)

Free self-serve sites with a page builder and custom HTML attract phishing pages on platform
subdomains, which can get the domain blocklisted. Teachers will also upload courses they do
not own.

- Signup verification and fraud checks, rules for publishing custom HTML.
- An abuse-report channel and a takedown process.
- Probably a grievance officer under India's IT Rules. Confirm with a lawyer.

### G-06 Free-tier economics (pricing decision)

Video transcoding, storage and delivery cost money for every free tenant. Cap video hours
and storage on free and starter plans; the entitlement system can enforce this. Default free
plans to unlisted YouTube video.

### G-07 Support and commercial basics (1–2 weeks plus people)

A help centre and in-app support (the WhatsApp gateway can be the inbox), a status page,
teacher agreement, terms of service, acceptable-use and refund policies, and an accountant's
check of the platform's own GST invoices to tenants.

## Recommendation at the time

1. Sell to institutes first; build the INFODIQE website and growth loops now.
2. Add individual teachers as a self-serve Starter tier once G-01 ships.
3. Price the segments separately.

On 22 December 2026 the founders chose to target institutes **and** individual teachers in
rural Assam together. That makes G-01 a launch blocker. See
[assam-go-to-market.md](assam-go-to-market.md).
