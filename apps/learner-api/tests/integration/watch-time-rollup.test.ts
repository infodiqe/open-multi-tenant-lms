/**
 * Hourly watch-time rollup (F-35). lectures.duration is free text and the admin saves clock
 * strings such as "34:00". The rollup used to cast it with ::numeric, which threw
 * "invalid input syntax for type numeric" and failed the tenant's whole rollup, so watch-time
 * totals, completion percentages and drop-off buckets were never written.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createLearner, createTenant, seedCourse, uid, type Learner, type SeededCourse, type Tenant } from "../../../admin-api/tests/integration/support/fixtures";
import { startStack, type Stack } from "../../../admin-api/tests/integration/support/stack";

let stack: Stack;
let tenant: Tenant;
let learner: Learner;
let course: SeededCourse;

const HLS_URL = "https://video.example.com/stream/master.m3u8";
// One lecture per duration format the rollup has to read, plus one it cannot.
const DURATIONS = ["34:00", "1:02:03", "90", "not a time", null] as const;

beforeAll(async () => {
  stack = await startStack();
  tenant = await createTenant(stack.db, "rollup");
  learner = await createLearner(stack.db, tenant.id);
  course = await seedCourse(stack.db, tenant.id, {
    videos: DURATIONS.map(() => ({ provider: "HLS" as const, key: HLS_URL })),
  });
  for (const [i, duration] of DURATIONS.entries()) {
    await stack.db.updateTable("lectures").set({ duration }).where("id", "=", course.lectureIds[i]).execute();
  }
  const now = new Date();
  for (const lectureId of course.lectureIds) {
    await stack.db
      .insertInto("lecture_watch_sessions")
      .values({
        id: uid("WS"),
        tenant_id: tenant.id,
        tenant_member_id: learner.id,
        course_id: course.id,
        lecture_id: lectureId,
        started_at: now,
        last_heartbeat_at: now,
        start_position: 0,
        end_position: 1020, // 17 minutes in
        seconds_watched: 600,
      })
      .execute();
  }
});
afterAll(() => stack?.stop());

describe("watch-time rollup", () => {
  it("rolls up every lecture whatever format its duration is in", async () => {
    const { rollupTenant } = await import("../../src/repositories/watch-time-rollup.repository");
    await rollupTenant(tenant.id, new Date(0));

    const daily = await stack.db.selectFrom("tenant_watch_time_daily").selectAll().where("tenant_id", "=", tenant.id).execute();
    expect(daily).toHaveLength(DURATIONS.length);
    expect(daily.every((r) => Number(r.total_seconds) === 600)).toBe(true);

    const pct = new Map(daily.map((r) => [r.lecture_id, Number(r.avg_completion_pct)]));
    expect(pct.get(course.lectureIds[0])).toBeCloseTo(1020 / (34 * 60), 3); // "34:00"
    expect(pct.get(course.lectureIds[1])).toBeCloseTo(1020 / 3723, 3); // "1:02:03"
    expect(pct.get(course.lectureIds[2])).toBe(1); // "90" seconds, capped at 100%
    expect(pct.get(course.lectureIds[3])).toBe(0); // unreadable: length unknown
    expect(pct.get(course.lectureIds[4])).toBe(0); // no duration

    const buckets = await stack.db.selectFrom("lecture_dropoff_buckets").select(["lecture_id", "bucket_index"]).where("tenant_id", "=", tenant.id).execute();
    const bucketOf = (id: string) => buckets.find((b) => b.lecture_id === id)?.bucket_index;
    expect(bucketOf(course.lectureIds[0])).toBe(5); // 50% of 34 minutes
    expect(bucketOf(course.lectureIds[2])).toBe(9);
    expect(bucketOf(course.lectureIds[3])).toBe(0);
  });
});
