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

    const courseA = await seedCourse(stack.db, a.id, { videos: [{ provider: "EVS", key: shared }] });
    await seedCourse(stack.db, b.id, {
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

    // The suite database may already hold rows from an earlier run of this test.
    await stack.db.deleteFrom("tenant_videos").where("source", "=", "BACKFILL").execute();
    await sql.raw(backfill).execute(stack.db);

    const rows = await stack.db
      .selectFrom("tenant_videos")
      .select(["evs_video_id", "tenant_id", "source"])
      .where("evs_video_id", "in", [shared, onlyB, yt])
      .execute();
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
