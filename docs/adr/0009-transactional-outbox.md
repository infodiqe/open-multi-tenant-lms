# ADR 0009: Transactional outbox for payment side effects

## Status

Accepted. Implements B-01; closes the F-08 crash window for order fulfilment.
B-02 (moving the remaining direct enqueues) and B-03 (refund handling) build on it.

## Context

Payment handling committed its state and then enqueued the follow-up job as two
separate steps. On the Razorpay webhook path the order was:

1. Insert the `payment_webhook_events` row (the dedupe record).
2. Mark the order `PAID`.
3. Enqueue the fulfilment job on BullMQ.

A crash or deploy between steps 1 and 3 lost the fulfilment permanently: the order
showed `PAID`, no enrolment existed, and when the gateway retried the webhook the
dedupe row from step 1 made the retry a no-op. The only recovery was the learner
opening the payment screen again so verify-payment re-queued the job. The same shape
existed on the Stripe path and in the verify-payment fallback.

## Decision

1. **One `outbox_events` table** ([migration 0006](../../db/migrations/0006_outbox_events.sql)):
   `id`, `tenant_id`, `topic`, `payload` (JSONB), `idempotency_key` (unique),
   `created_at`, `updated_at`, `published_at`, `attempts`, `last_error`. One row is one
   promised follow-up job.
2. **Writers insert in the same transaction** as the business change. The Razorpay and
   Stripe webhook handlers now record the webhook event, mark the order paid and insert
   the `order.paid` outbox row in a single transaction; the verify-payment fallback
   does the same when it settles a pending order. A crash rolls all of it back, so the
   gateway retry is processed afresh rather than deduped against a lost job.
3. **Idempotency key per promise, not per delivery.** For fulfilment the key is
   `order.paid:<order_id>`, so a webhook and a verify-payment fallback racing to fulfil
   the same order produce one row. An order needs fulfilment once, ever; the worker
   already guards on the `fulfilled` metadata flag.
4. **A dispatcher publishes.** `outbox-dispatcher.worker.ts` polls every second,
   claims unpublished rows with `FOR UPDATE SKIP LOCKED` (several worker processes may
   dispatch side by side), publishes each to its BullMQ queue with the outbox id as the
   job id, and stamps `published_at` in the same transaction.
5. **At-least-once, effectively once.** A crash after publishing but before the stamp
   rolls the batch back and the next poll republishes with the same job id, which
   BullMQ dedupes; the fulfilment worker is idempotent besides. Unknown topics are
   stamped published with `last_error` set and logged, so one bad row cannot block the
   rows behind it.

## Consequences

Positive:

- A paid order always carries its fulfilment promise in the same commit. The lost-job
  window is closed: worst case the job runs seconds later, after a restart.
- The outbox is the audit trail for owed side effects: unpublished rows older than a
  threshold are directly measurable, which the BullMQ-only design could not show.
- Refunds (B-03), receipt emails and usage counters (B-02), and WhatsApp or push
  notifications can publish through the same table instead of each inventing a retry.

Trade-offs:

- Fulfilment now runs one poll interval (about a second) after the webhook commits.
  The webhook response does not wait for the queue either way.
- Publishing happens while the claim transaction holds row locks. Batches are small
  (20) and publishes are local Redis writes, but a slow Redis stalls the batch; the
  transaction then rolls back and the next poll retries.
- Direct BullMQ enqueues remain in the cart and checkout fallbacks and in the
  notification path. B-02 moves them; until then those paths keep their smaller
  crash window, mitigated by the per-order key once they write outbox rows instead.
- The dispatcher runs in every learner-api worker process. `SKIP LOCKED` makes that
  safe, at the cost of a one-second `SELECT` per process per second against a partial
  index.

## Alternatives considered

- **Enqueue inside the transaction.** Publishing to Redis cannot join the Postgres
  transaction, so a rollback after a successful enqueue would run a job for a payment
  that was never recorded. Rejected.
- **Poll `payment_orders` for PAID-but-unfulfilled rows.** No new table, but the
  reconciler would need per-topic queries over business tables, cannot represent
  events with no order row (refunds, OTPs), and silently invents work from state
  rather than recording intent. A periodic reconciler is still worthwhile for Stripe
  orders stuck in `PAYMENT_PENDING` (B-04); it is a complement, not the mechanism.
- **`LISTEN`/`NOTIFY` dispatch.** Lower latency than polling, but notifications are
  not durable across a listener restart and add a connection-management failure mode
  for a one-second saving. Polling is enough at this scale.
