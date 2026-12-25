/**
 * C-02 (F-05, ADR 0008): the backfill in migration 0005 gives every EVS video that
 * lectures already use to exactly one tenant, the earliest, and leaves the rest alone.
 *
 * Migrations run once at the start of the suite, before any data exists, so this
 * re-runs the migration's backfill statements against seeded lectures.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createTenant, seedCourse, short } from "./support/fixtures";
import { startStack, type Stack } from "./support/stack";

let stack: Stack;
beforeAll(async () => {
  stack = await startStack();
});
afterAll(() => stack?.stop());

const migration = readFileSync(join(__dirname, "../../../../db/migrations/0005_tenant_videos.sql"), "utf8");
const backfill = migration.slice(migration.indexOf("-- Backfill"));

describe("tenant_videos backfill", () => {
  it("assigns each used EVS video to the earliest tenant, once, and skips other providers", async () => {
    const a = await createTenant(stack.db, "tv-a");
    const b = await createTenant(stack.db, "tv-b");
    const shared = `evs_shared_${short()}`;
    const onlyB = `evs_b_${short()}`;
    const yt = `yt_${short()}`;

    const courseA = await seedCourse(stack.db, a.id, { ownVideos: false, videos: [{ provider: "EVS", key: shared }] });
    await seedCourse(stack.db, b.id, {
      ownVideos: false,
      videos: [
        { provider: "EVS", key: shared },
        { provider: "EVS", key: onlyB },
        { provider: "YOUTUBE", key: yt },
      ],
    });
    // Make A's use unambiguously the earliest.
    await stack.db
      .updateTable("lectures")
      .set({ created_at: new Date("2020-01-01T00:00:00Z") })
      .where("id", "=", courseA.lectureIds[0])
      .execute();

    // Run the backfill into an empty copy of the table, so rows other tests of the
    // suite registered in the real one cannot collide with it.
    await sql`DROP TABLE IF EXISTS tenant_videos_scratch`.execute(stack.db);
    await sql`CREATE TABLE tenant_videos_scratch (LIKE tenant_videos INCLUDING ALL)`.execute(stack.db);
    await sql.raw(backfill.replaceAll('"tenant_videos"', '"tenant_videos_scratch"')).execute(stack.db);
    const rows = (
      await sql<{ evs_video_id: string; tenant_id: string; source: string }>`
        SELECT evs_video_id, tenant_id, source FROM tenant_videos_scratch WHERE evs_video_id IN (${sql.join([shared, onlyB, yt])})`.execute(stack.db)
    ).rows;
    await sql`DROP TABLE tenant_videos_scratch`.execute(stack.db);
    const owner = Object.fromEntries(rows.map((r) => [r.evs_video_id, r]));

    expect(owner[shared].tenant_id).toBe(a.id);
    expect(owner[shared].source).toBe("BACKFILL");
    expect(owner[onlyB].tenant_id).toBe(b.id);
    expect(owner[yt]).toBeUndefined();
    expect(rows).toHaveLength(2);
  });

  it("enforces one owner per video", async () => {
    const t = await createTenant(stack.db, "tv-uniq");
    const id = `evs_${short()}`;
    const insert = (rowId: string) =>
      stack.db
        .insertInto("tenant_videos")
        .values({ id: rowId, tenant_id: t.id, evs_video_id: id, source: "OPERATOR" })
        .execute();
    await insert(`tv_${short()}`);
    await expect(insert(`tv_${short()}`)).rejects.toThrow();
  });
});
