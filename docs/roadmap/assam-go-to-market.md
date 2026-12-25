# Go-to-market: rural Assam

Decision date: 22 December 2026. This page sets the target segment and what it changes in
the product and the plan. It supersedes the "mid-size test-prep institutes" beachhead in
[review-and-signoff.md](review-and-signoff.md).

## Target segment

Education institutes, coaching institutes and individual teachers in rural Assam who want to
teach online and grow digitally. The company helps them use the application and, for a fee,
runs their digital marketing from inside it.

**Not yet validated.** See [Is the business proven?](#is-the-business-proven). Before the
full build, run 20–30 field interviews in 2–3 districts (this replaces the earlier "10–15
institute interviews" condition) and run the pilot against its pass criteria.

## Is the business proven?

**No.** As of 22 December 2026 there is no evidence that rural Assam teachers will pay for
this platform or for the marketing service. There are encouraging signals about access, and
none about willingness to pay. Treat the segment as a hypothesis until the pilot passes the
criteria below.

### Signals found (desk research, 22 December 2026)

| Signal | What it suggests | Source and caveat |
| --- | --- | --- |
| Over 90% of rural households in Assam own a smartphone, and over 85% of children aged 14–16 can use one (ASER 2024) | Learners can be reached on phones | [Assam Tribune report on ASER 2024](https://epaper.assamtribune.com/assam/school-enrolment-soars-but-assam-struggles-with-mathematics-proficiency-report-1566293). Newspaper report; check the primary ASER 2024 Assam page |
| In 2020, 81.4% of rural Assam students with phones received materials over WhatsApp, but only 24.9% attended online classes | WhatsApp is the working channel; live online classes struggle | ASER 2020 (rural), as summarised in press coverage found by search; not checked against the primary ASER report. Pandemic-era figures |
| Shared family phones and weak connectivity block class attendance | Recorded and downloadable lessons matter more than live ones | [The Quint, Hojai district](https://www.thequint.com/my-report/assam-hojai-online-classes-a-struggle-for-economically-weak); qualitative |
| Language proficiency limits rural and tribal students' use of education technology | Assamese UI and content are required, not optional | 2025 study of rural and urban Assam, found via search ([AMU journal](https://pressto.amu.edu.pl/index.php/sr/article/download/42674/35671/96718)) |
| The state runs Assamese-language lessons on YouTube (e-Kaksha, Classes I–X, 2,300+ videos) | Learners already watch Assamese lessons online, for free | [Samagra Shiksha Assam](https://ssa.assam.gov.in/taxonomy/term/5805) |
| Small Assam edtech startups teach in Assamese or for state exams (Gyan Panda, Let's Learn Together) | Some demand for vernacular paid content | [Startup Assam](https://startup.assam.gov.in/?p=3808), [The Sentinel](https://sentinelassam.com/life/a-helping-hand-for-aspirants-of-competitive-examinations-from-vernacular-mediums-620630). Self-reported and dated; current status unknown |
| About 40% of children in India take paid private tuition (ASER 2021, national) | Paid tuition is a large, existing habit | [ASER 2021 household findings](https://img.asercentre.org/graphics/householdmajorfindings2.pdf). National figure; the Assam figure is in the [ASER 2022 Assam page](https://img.asercentre.org/docs/ASER%202022%20report%20pdfs/State%20pages/6%20pagers_English/assam_3.pdf) and was not extracted |

### Not known

- How many tuition teachers and coaching institutes operate in rural Assam, and their income.
- Whether they want to teach online at all, or mainly want more students for classroom
  batches. The second is a marketing and management need, not an online-teaching need.
- What they pay for software or marketing today, and what they would pay.
- What they use instead. The likely alternative, not verified, is free tools: YouTube,
  WhatsApp groups, Google Forms and a UPI QR code. The product has to beat free.

### Pilot pass criteria (proposed; adjust before the pilot starts)

| Question | Suggested threshold after 3 months |
| --- | --- |
| Do they adopt it? | At least 7 of 10 pilot tenants publish a site and run a batch in the app |
| Do learners use it? | Most pilot tenants have active learners every week |
| Does it replace free tools? | At least half record fees or attendance in the app instead of a notebook or spreadsheet |
| Will they pay for marketing? | At least 3 tenants pay for the Grow service by month 3 |
| Will they pay for the platform? | At least half say yes to a named monthly price when the fee waiver ends |

If the pilot misses these, revisit the segment before building platform-collected payouts and
the Android app, which are the largest pieces of segment work.

## Use cases for local teachers

These are product hypotheses to test in the field interviews, not observed behaviour. Each
names what the platform does today and what is still a gap.

### 1. Village tuition teacher, Class 8–10 maths and science

Teaches 40–60 students in home batches; collects fees in cash; shares notes on WhatsApp.

- **With INFODIQE:** a free branded site on a subdomain (exists); batches with a weekly
  timetable (batches exist, timetable G-11); attendance on the phone (G-11); fees recorded as
  cash or UPI with a WhatsApp receipt (G-09); lessons recorded as unlisted YouTube videos for
  students who miss class (exists); a weekly test with results sent to parents on WhatsApp
  (tests exist, parent updates G-11).
- **Grows by:** a Google Business Profile listing and local Facebook posts run by the Grow
  service; a referral offer for students who bring friends.
- **Pays for:** probably the Grow service before the platform.

### 2. Coaching institute in a district town, state competitive exams

Prepares aspirants for state recruitment exams such as ADRE or APSC; has classroom batches
and students in villages who cannot travel.

- **With INFODIQE:** an online batch for remote students; mock test series with ranks and
  scholarships (exists); encrypted video to stop recordings being shared (exists); paid
  enrollment through its own Razorpay (exists) or platform-collected UPI (G-01); live classes
  (workstream 6).
- **Grows by:** Meta lead ads to aspirants and parents in nearby districts, leads tracked to
  enrollment in the lead inbox (G-12).
- **Pays for:** the platform and the Grow service; the strongest early-paying profile.

### 3. Individual teacher building a personal brand

An Assamese-language tutor with a local reputation or a small YouTube following, wanting to
earn from paid courses.

- **With INFODIQE:** a storefront with their name and brand from the AI site builder
  (exists); paid courses with certificates (exists); payment collection without a business
  gateway account (G-01, required); a custom domain later as a paid extra (exists).
- **Grows by:** the free YouTube channel as a funnel into paid courses; WhatsApp broadcasts.
- **Pays for:** a commission on sales; needs G-01 before any revenue.

### 4. Skills trainer

Runs computer, spoken English or vocational courses in a block town.

- **With INFODIQE:** courses with certificates carrying the trainer's brand (exists); offline
  fees (G-09); attendance (G-11).
- **Grows by:** Google Business Profile and local Facebook ads.

## Will it help teachers launch their brands and grow digitally?

**The product can, once the segment gaps close; whether teachers will adopt and pay is
unproven.** Today the platform already gives a teacher a branded site, courses, tests,
certificates and paid checkout, which is more than free tools offer. For rural Assam it is
not enough on its own. Teachers will judge it on four things:

1. **Does it get me more students?** That is the Grow service and the lead inbox, not the LMS.
2. **Does it save me time running my batches?** Fees, attendance and parent updates (G-09,
   G-11).
3. **Can I and my students use it in Assamese on a cheap phone and a weak signal?** (G-08,
   G-10).
4. **Can I get paid without a business account?** (G-01).

Assisted onboarding (G-13) and people on the ground in Assam decide whether teachers get
far enough to see that value.

## What the segment needs, against what exists

Checked in the code on 22 December 2026. Gap ids are tracked in
[findings.md](findings.md#product-and-commercial-gaps).

| Need | In the code today | Gap | Effort (eng-weeks) |
| --- | --- | --- | --- |
| Assamese UI (also Bengali, Hindi, English) | No translation framework; UI is English only. A `multi_language_enabled` flag exists for content | G-08 | 4–6, plus translation |
| Teachers without a business payment account | Each tenant brings its own Razorpay or Stripe | G-01 | 4–6 |
| Cash and direct-UPI fee collection | No manual or offline payment recording | G-09 | 2–3 |
| Low bandwidth and low-end Android phones | Encrypted HLS video and YouTube links exist; no offline-capable web app | G-10 | 2–3 |
| Hybrid coaching (classroom plus online) | Batches, tests, certificates exist; no attendance, timetable or parent features | G-11 | 3–4 |
| Live classes | Missing | (workstream 6) | 4–6, already in the plan; no longer on hold |
| WhatsApp as the main channel | Gateway inbox exists; LMS integration planned | (workstream 8) | 7–10, already in the plan; moves forward |
| Selling the marketing service | Console add-ons catalogue and entitlements exist | n/a | None for billing |
| Lead capture and pipeline | Member forms only | G-12 | Part of the marketing service below |
| Helping teachers use the app | Self-serve signup and onboarding quiz exist | G-13 | 1–2 |

The quality levels euron-video-system produces were not checked; confirm it can serve a low
rendition (240p or 360p) for 2G and 3G connections.

## Managed digital marketing

A paid add-on ("Grow"), built in three stages. Do not build an ads platform before the
service has paying clients.

### Stage 1: service-led (G-12, 4–6 weeks of software; sell from the pilot)

- The company's marketing team runs campaigns in each client's own Meta and Google accounts
  through partner access. The client pays Meta or Google for ad spend directly; the company
  charges a monthly service fee. This avoids reselling ad spend. Confirm the tax treatment
  with an accountant.
- The app provides:
  - A lead inbox: a pipeline from forms, WhatsApp and Meta lead ads to enrollment.
  - UTM attribution on top of the existing pixels, and a monthly client report: leads, cost
    per lead, enrollments.
  - A request workflow: the client asks for a campaign, uploads photos and approves creative.
  - The Grow add-on in billing (catalogue exists).

### Stage 2: tools in the app (6–8 weeks, after Stage 1 has paying clients)

- Google Business Profile management ("coaching near me" is likely the main local channel).
- Scheduled posts to Facebook, Instagram and YouTube.
- WhatsApp broadcast campaigns through the gateway.
- AI-written posters and copy in Assamese, using the existing AI authoring.

### Stage 3: self-serve ads (later, only if Stage 2 shows demand)

Needs Meta Marketing API app review and Google Ads API access; both take weeks and are
outside the company's control.

### Legal constraints on ads

- India's DPDP Act prohibits targeted advertising and behavioural tracking directed at
  children. Target parents and adult learners. Meta also restricts targeting under-18s.
- India has guidelines on misleading coaching advertisements (toppers, selection rates,
  guaranteed results). Have a lawyer confirm the current rules before writing client ad copy.

Design: [architecture-improvements.md §16](architecture-improvements.md#16-leads-and-the-marketing-service).

## Helping teachers use the application (G-13)

Adoption here is a people problem first.

- **Done-for-you setup.** The team builds the teacher's site and first course on a call. The
  console needs a consented, audited "act on behalf of tenant" mode; whether one exists was
  not checked.
- **Help in Assamese.** Short video tutorials, WhatsApp support through the gateway inbox,
  in-app guided tours.
- **Local reach.** Demo camps in district towns, partnerships with computer centres or Common
  Service Centres, teacher associations. Budget for field sales.
- **Built-in marketing.** "Powered by INFODIQE" badge on free sites; referral rewards for
  teachers who bring in other teachers (G-02).

## Changes to the plan

| Change | Effect |
| --- | --- |
| Add the segment work: G-01, G-08 to G-13 | +20–30 eng-weeks |
| Add commercial basics: INFODIQE website and growth (G-02), rebrand (G-04), abuse (G-05), support (G-07) | +7–12 eng-weeks |
| Un-hold live classes | Already in the plan |
| Move WhatsApp and the Android app forward | Re-sequencing only |
| Defer iOS, white-label tenant apps, learner AI assistant, creator tools (G-03) | −4–6 eng-weeks |
| Custom domains become a paid extra; subdomains are fine for most teachers | Lower priority |

Revised total: **about 90–130 engineer-weeks**, up from 67–94. Note: the chat summary on
22 December quoted 85–120 because it left out the commercial basics; 90–130 is the correct
sum. Full-scope public launch moves to about **week 30–36 with 6 engineers** (about week
36–42 with 5). Estimates are judgement from reading the code; add 20–30% contingency.

## Getting clients early

The pilot avoids the payments blocker by keeping money outside the platform.

| When (team starts 4 January 2027) | What |
| --- | --- |
| Now | Field interviews; recruit pilot teachers; trademark search; lawyer and accountant |
| Weeks 1–6 | Phase 0 security work, VPS production setup, rebrand, Stage 1 lead inbox and reports |
| **Weeks 7–10** (late Feb – Mar 2027) | **Pilot:** 5–10 teachers and institutes in one district, platform fee waived for 3 months. Learners pay teachers directly; teachers enrol them in the app (already works). **Sell the Grow marketing service from day one**: first revenue |
| About weeks 18–24 (May – Jun 2027) | Paid platform plans, once platform-collected UPI, offline fees and the Assamese storefront ship |
| About weeks 30–36 (Aug – Sep 2027) | Android app and wider rollout across Assam |

## Risks

- **Ability to pay.** Rural teachers can pay little. The platform fee alone will struggle to
  cover field sales and support; the marketing service has to carry the margin. Test prices
  in the pilot. No price has been set or verified.
- **Market size** is unverified (see above).
- **Video costs** on free plans: default to unlisted YouTube, cap encrypted video hours.
- **Minors' data.** Most learners are minors; parental consent under the DPDP Act is required.
- **Field operations.** Assisted onboarding and local sales need people in Assam, not only
  software.
