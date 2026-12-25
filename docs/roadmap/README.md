# Launch roadmap

This folder holds the launch plan for taking the multi-tenant LMS to production with a
mobile app and WhatsApp support, the review that signed it off, and the work that follows
from it. Start here if you are joining the team.

Status on 22 December 2026: **conditional go.** Phase 0 (foundation hardening plus pilot
readiness, about 6 weeks) is approved to start. The target segment is education institutes,
coaching institutes and individual teachers in rural Assam, under the brand **INFODIQE LMS**.
A free pilot with 5–10 teachers is planned for weeks 7–10. The full build starts when the
conditions in [review-and-signoff.md](review-and-signoff.md#22-december-2026-target-segment-decided)
are cleared.

## Reading order

| # | Page | Read it to learn |
| --- | --- | --- |
| 1 | [assam-go-to-market.md](assam-go-to-market.md) | Who we sell to, teacher use cases, whether the market is proven, the managed marketing service and the pilot |
| 2 | [review-and-signoff.md](review-and-signoff.md) | The technical and market sign-off, its conditions and the dated updates since |
| 3 | [commercial-readiness.md](commercial-readiness.md) | What is needed to sell commercially and for the platform to market itself |
| 4 | [findings.md](findings.md) | Every defect (F-xx) and product gap (G-xx), with severity, where it lives, the fix and how to verify it |
| 5 | [architecture-improvements.md](architecture-improvements.md) | The target design for each change, including localisation, payouts, leads, low bandwidth and VPS deployment |
| 6 | [phase-0-backlog.md](phase-0-backlog.md) | Ticket-ready Phase 0 work in order, with acceptance criteria. Pick up work here |
| 7 | [launch-plan.md](launch-plan.md) | All workstreams, applications and services, the sequence and open decisions |
| 8 | [progress.md](progress.md) | What is done, in review and in progress, ticket by ticket. Updated by every task ([AGENTS.md](../../AGENTS.md)) |

## Your first week

1. Run the stack locally: [../guides/quickstart-local.md](../guides/quickstart-local.md)
   and [../guides/walkthrough.md](../guides/walkthrough.md).
2. Read the design: [../architecture/HLD.md](../architecture/HLD.md),
   [../architecture/LLD.md](../architecture/LLD.md) and
   [../architecture/security.md](../architecture/security.md#known-gaps).
3. Read [findings.md](findings.md), then take a ticket from
   [phase-0-backlog.md](phase-0-backlog.md). Each ticket names its finding ids.
4. Run `pnpm typecheck`, `pnpm lint` and `pnpm test` before every pull request. Integration
   and end-to-end suites need Docker: see [../guides/testing.md](../guides/testing.md).

## How to keep these pages current

- When you close a finding, mark it **Closed** in [findings.md](findings.md) with the pull
  request link, and remove the gap from [../architecture/security.md](../architecture/security.md)
  if it is listed there.
- When an estimate or decision changes, update [launch-plan.md](launch-plan.md) and note the
  date. Do not edit the sign-off record: add a dated note under it instead.
- Estimates are engineering judgement from reading the code, not measurements. Add 20–30%
  contingency when planning.
