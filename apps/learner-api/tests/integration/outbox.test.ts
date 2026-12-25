/**
 * Transactional outbox (ADR 0009, B-01/F-08): the crash window between committing a
 * payment and enqueueing its fulfilment.
 *
 * The webhook commits the PAID update and the outbox row together while no dispatcher
 * is running (the crashed process). The queue must be empty and the learner unenrolled
 * at that point: on the old code the job was enqueued directly, so this state was
 * unreachable and a crash after the enqueue record lost the enrolment for good.
 * Starting the dispatcher ("restart") must publish exactly one job (the outbox id as
 * the job id), the worker then enrols the learner once, and neither a second dispatch
 * nor a replayed webhook delivery may create a second row, job or enrolment.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createLearner, createTenant, seedCourse, type Learner, type SeededCourse, type Tenant } from "../../../admin-api/tests/integration/support/fixtures";
import { connectGateway, eventually } from "../../../admin-api/tests/integration/support/flows";
import { call, startStack, type CapturedWebhook, type Stack } from "../../../admin-api/tests/integration/support/stack";

let stack: Stack;
let tenant: Tenant;
let course: SeededCourse;
let learner: Learner;
let stopWorker: () => Promise<void>;
let stopDispatcher: () => void;
let dispatchOutboxBatch: () => Promise<number>;
type QueueModule = typeof import("../../src/queues/webhook-fulfillment.queue");
let queue: ReturnType<QueueModule["getWebhookFulfillmentQueue"]>;

async function jobsForOrder(orderId: string) {
  const jobs = await queue.getJobs(["waiting", "active", "delayed", "completed", "failed", "paused", "prioritized", "waiting-children"]);
  return jobs.filter((j) => (j.data as { orderId?: string }).orderId === orderId);
}

const outboxRow = (orderId: string) =>
  stack.db
    .selectFrom("outbox_events")
    .selectAll()
    .where("idempotency_key", "=", `order.paid:${orderId}`)
    .executeTakeFirst();

const enrollmentsOf = () =>
  stack.db.selectFrom("enrollments").select(["id"]).where("tenant_id", "=", tenant.id).where("tenant_member_id", "=", learner.id).where("course_id", "=", course.id).execute();

beforeAll(async () => {
  stack = await startStack();
  // Imports happen after startStack has written the test env (config is read at import).
  const queueModule = await import("../../src/queues/webhook-fulfillment.queue");
  queue = queueModule.getWebhookFulfillmentQueue();
  const dispatcher = await import("../../src/queues/outbox-dispatcher.worker");
  dispatchOutboxBatch = dispatcher.dispatchOutboxBatch;
  stopDispatcher = dispatcher.stopOutboxDispatcher;
  const worker = await import("../../src/queues/webhook-fulfillment.worker");
  stopWorker = worker.stopWebhookFulfillmentWorker;
  // Deliberately NOT started yet: dispatcher and fulfilment worker.
});

afterAll(async () => {
  stopDispatcher?.();
  await stopWorker?.();
  await stack?.stop();
});

describe("outbox", () => {
  it("survives a crash between payment commit and enqueue, then enrols exactly once", async () => {
    tenant = await createTenant(stack.db, "outbox");
    await connectGateway(stack, tenant, "RAZORPAY");
    course = await seedCourse(stack.db, tenant.id, { purchaseMode: "PAID", priceInr: 1499, priceUsd: 49 });
    learner = await createLearner(stack.db, tenant.id);

    const created = await call(stack.learner, "POST", "/checkout/create-order", {
      token: learner.token,
      host: tenant.host,
      body: { order_type: "COURSE", item_id: course.id, currency: "INR" },
    });
    expect(created.status, created.text).toBe(201);
    const order = created.body.data as { order_id: string; gateway_order_id: string };

    // Pay on the stub; it delivers the signed webhook to the learner app.
    const sent = stack.webhooks.length;
    const payRes = await fetch(`${stack.stubs}/razorpay/pay`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ outcome: "paid", order_id: order.gateway_order_id }),
    });
    expect(payRes.status).toBe(200);
    const hook = stack.webhooks.slice(sent).find((h) => h.target === "learner") as CapturedWebhook;
    expect(hook, "stub webhook delivered").toBeTruthy();

    // The webhook transaction commits: order PAID, outbox row written and unpublished.
    const committed = await eventually(async () => {
      const [o, row] = await Promise.all([
        stack.db.selectFrom("payment_orders").select(["status"]).where("id", "=", order.order_id).executeTakeFirst(),
        outboxRow(order.order_id),
      ]);
      return o?.status === "PAID" && row ? row : undefined;
    });
    expect(committed, "order PAID with an unpublished outbox row").toBeTruthy();
    expect(committed!.published_at).toBeNull();

    // "Crashed" state: nothing enqueued, nobody enrolled.
    expect(await jobsForOrder(order.order_id)).toHaveLength(0);
    expect(await enrollmentsOf()).toHaveLength(0);

    // Restart: dispatcher publishes, worker enrols.
    const dispatcher = await import("../../src/queues/outbox-dispatcher.worker");
    dispatcher.startOutboxDispatcher();
    const published = await eventually(async () => {
      const row = await outboxRow(order.order_id);
      return row?.published_at ? row : undefined;
    });
    expect(published, "dispatcher stamped the row published").toBeTruthy();

    const jobs = await jobsForOrder(order.order_id);
    expect(jobs).toHaveLength(1);
    expect(jobs[0].id).toBe(published!.id);

    const worker = await import("../../src/queues/webhook-fulfillment.worker");
    worker.startWebhookFulfillmentWorker();
    const enrolled = await eventually(async () => {
      const rows = await enrollmentsOf();
      return rows.length === 1 ? rows : undefined;
    });
    expect(enrolled, "learner enrolled after restart").toBeTruthy();

    // No second copy from anything: another dispatch pass, and a gateway-style replay
    // of the same webhook delivery.
    await dispatchOutboxBatch();
    const replay = await stack.replay(hook);
    expect(replay.status).toBe(200);
    await eventually(async () => {
      const rows = await stack.db.selectFrom("outbox_events").select(["id"]).where("idempotency_key", "=", `order.paid:${order.order_id}`).execute();
      return rows.length === 1 ? rows : undefined;
    });
    expect(await jobsForOrder(order.order_id)).toHaveLength(1);
    expect(await enrollmentsOf()).toHaveLength(1);
    const allRows = await stack.db.selectFrom("outbox_events").select(["id"]).where("tenant_id", "=", tenant.id).execute();
    expect(allRows).toHaveLength(1);
  });
});
