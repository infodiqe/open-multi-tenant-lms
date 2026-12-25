import { ulid } from "ulid";
import type { Kysely, Transaction } from "kysely";
import { db } from "../db/connection";
import type { DB } from "../db/types";
import type { WebhookFulfillmentJob } from "../queues/webhook-fulfillment.queue";

/** Anything that can run Kysely queries: the pool handle or an open transaction. */
export type DbExecutor = Kysely<DB> | Transaction<DB>;

/**
 * Transactional outbox (ADR 0009, F-08). Writers insert a row in the SAME transaction
 * as the business change that must not lose its follow-up job; the dispatcher in
 * queues/outbox-dispatcher.worker.ts publishes it to BullMQ afterwards. At-least-once:
 * a crash after publishing but before the published stamp republishes with the outbox
 * id as the BullMQ job id, so the queue dedupes and consumers stay idempotent.
 */
export const ORDER_PAID_TOPIC = "order.paid";

export interface InsertOutboxEventInput {
  tenantId: string;
  topic: string;
  payload: unknown;
  idempotencyKey: string;
}

/**
 * Insert one outbox row. Returns the row id, or null when the idempotency key already
 * exists (the follow-up was already recorded, e.g. a webhook and the verify-payment
 * fallback raced to fulfil the same order). Never throws on conflict.
 */
export async function insertOutboxEvent(
  executor: DbExecutor,
  input: InsertOutboxEventInput
): Promise<string | null> {
  const id = ulid();
  const now = new Date();
  const row = await executor
    .insertInto("outbox_events")
    .values({
      id,
      tenant_id: input.tenantId,
      topic: input.topic,
      payload: JSON.stringify(input.payload),
      idempotency_key: input.idempotencyKey,
      created_at: now,
      updated_at: now,
      published_at: null,
      attempts: 0,
      last_error: null,
    })
    .onConflict((oc) => oc.column("idempotency_key").doNothing())
    .returning("id")
    .executeTakeFirst();
  return row?.id ?? null;
}

/** One fulfilment per order, ever: the key is the order, not the delivery that won. */
export function orderPaidIdempotencyKey(orderId: string): string {
  return `${ORDER_PAID_TOPIC}:${orderId}`;
}

/** Record that an order needs fulfilment. Call inside the transaction that marks it paid. */
export async function insertOrderPaidOutboxEvent(
  executor: DbExecutor = db,
  payload: WebhookFulfillmentJob
): Promise<string | null> {
  return insertOutboxEvent(executor, {
    tenantId: payload.tenantId,
    topic: ORDER_PAID_TOPIC,
    payload,
    idempotencyKey: orderPaidIdempotencyKey(payload.orderId),
  });
}
