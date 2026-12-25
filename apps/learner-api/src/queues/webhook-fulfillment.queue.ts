import { Queue } from "bullmq";
import config from "../config";
import { bullmqConnection } from "../lib/redis";

const redisConnection = bullmqConnection;

const defaultJobOptions = {
  attempts: 3,
  backoff: { type: "exponential" as const, delay: 10_000 },
  removeOnComplete: { count: 200 },
  removeOnFail: { count: 500 },
};

const webhookFulfillmentQueue = new Queue("webhook-fulfillment", {
  connection: redisConnection,
  prefix: config.BULLMQ_PREFIX,
  defaultJobOptions,
});

export interface WebhookFulfillmentJob {
  tenantId: string;
  orderId: string;
  eventId: string;
  paymentId: string;
  eventType: string;
  orderType: string;
  source: "WEBHOOK" | "VERIFICATION_FALLBACK";
}

export async function queueWebhookFulfillment(data: WebhookFulfillmentJob) {
  await webhookFulfillmentQueue.add("fulfill", data, {
    jobId: `webhook-fulfill-${data.orderId}-${data.eventId}`,
  });
}

/**
 * Publish a fulfilment job recorded in the outbox (ADR 0009). The outbox row id is
 * the job id, so a dispatcher that crashes after publishing but before stamping the
 * row republishes the same job instead of a second one. BullMQ dedupes on jobId and
 * the worker is idempotent on the fulfilled flag, giving an effective exactly-once run.
 */
export async function publishWebhookFulfillment(data: WebhookFulfillmentJob, outboxId: string) {
  await webhookFulfillmentQueue.add("fulfill", data, { jobId: outboxId });
}

/** The queue itself, for tests and operational inspection. */
export function getWebhookFulfillmentQueue() {
  return webhookFulfillmentQueue;
}
