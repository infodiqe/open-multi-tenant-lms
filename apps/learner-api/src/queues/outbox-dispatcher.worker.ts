import { db } from "../db/connection";
import logger from "../utils/logger";
import { sanitizeForLog } from "../utils/log-safe";
import { publishWebhookFulfillment, type WebhookFulfillmentJob } from "./webhook-fulfillment.queue";
import { ORDER_PAID_TOPIC } from "../repositories/outbox.repository";

/**
 * Outbox dispatcher (ADR 0009, F-08). Polls unpublished rows, publishes each to its
 * BullMQ queue and stamps published_at, all in one transaction per batch:
 *
 * - Rows are claimed with FOR UPDATE SKIP LOCKED, so several worker processes can
 *   dispatch side by side without claiming the same row.
 * - Publishing happens while the locks are held (small batches). If the process dies
 *   mid-batch the transaction rolls back and the next poll republishes; the outbox id
 *   is the BullMQ job id, so an already-added job is deduped by the queue.
 * - An unknown topic is a producer bug. The row is stamped published with last_error
 *   set so one bad row cannot block the rows behind it, and the error is logged.
 */
export const OUTBOX_POLL_MS = 1_000;
export const OUTBOX_BATCH_SIZE = 20;

function parsePayload(raw: unknown): WebhookFulfillmentJob {
  const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
  return parsed as WebhookFulfillmentJob;
}

export async function dispatchOutboxBatch(limit: number = OUTBOX_BATCH_SIZE): Promise<number> {
  return db.transaction().execute(async (trx) => {
    const batch = await trx
      .selectFrom("outbox_events")
      .selectAll()
      .where("published_at", "is", null)
      .orderBy("created_at", "asc")
      .limit(limit)
      .forUpdate()
      .skipLocked()
      .execute();

    for (const row of batch) {
      let lastError: string | null = null;
      if (row.topic === ORDER_PAID_TOPIC) {
        await publishWebhookFulfillment(parsePayload(row.payload), row.id);
      } else {
        lastError = `unknown outbox topic: ${row.topic}`;
        logger.error(
          `[outbox] ${sanitizeForLog(row.id)} has unknown topic ${sanitizeForLog(row.topic)}; marking published without dispatching`
        );
      }
      await trx
        .updateTable("outbox_events")
        .set({
          published_at: new Date(),
          updated_at: new Date(),
          attempts: row.attempts + 1,
          last_error: lastError,
        })
        .where("id", "=", row.id)
        .execute();
    }
    return batch.length;
  });
}

let timer: NodeJS.Timeout | null = null;
let dispatching = false;

async function poll(): Promise<void> {
  if (dispatching) return;
  dispatching = true;
  try {
    await dispatchOutboxBatch();
  } catch (err) {
    // Redis or Postgres unreachable: rows stay unpublished and the next poll retries.
    // Log the error kind only; a publish error could echo queue or payload details.
    logger.error(`[outbox] dispatch failed (${err instanceof Error ? err.name : "Error"}); will retry`);
  } finally {
    dispatching = false;
  }
}

export function startOutboxDispatcher(): void {
  if (timer) return;
  void poll();
  timer = setInterval(() => {
    void poll();
  }, OUTBOX_POLL_MS);
  timer.unref?.();
  logger.info(`[outbox] Dispatcher started (poll every ${OUTBOX_POLL_MS}ms, batch ${OUTBOX_BATCH_SIZE})`);
}

export function stopOutboxDispatcher(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
