/**
 * C-03 (F-05, ADR 0008): a tenant can only list, resolve, preview and attach EVS
 * videos it owns. Another tenant's video behaves exactly like a missing one.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createTenant, grant, seedCourse, short, uid, type Tenant } from "./support/fixtures";
import { call, startStack, type Stack } from "./support/stack";

let stack: Stack;
let a: Tenant;
let b: Tenant;
const videoA = `evs_a_${short()}`;
const videoB = `evs_b_${short()}`;

beforeAll(async () => {
  stack = await startStack();
  a = await createTenant(stack.db, "vid-a");
  b = await createTenant(stack.db, "vid-b");
  for (const t of [a, b]) await grant(stack.db, t.id, { self_paced_courses_enabled: true, self_paced_courses_count: "unlimited" });
  for (const [t, v, title] of [[a, videoA, "Alpha lecture"], [b, videoB, "Beta lecture"]] as const) {
    await stack.db
      .insertInto("tenant_videos")
      .values({ id: uid("TV"), tenant_id: t.id, evs_video_id: v, title, source: "OPERATOR" })
      .execute();
  }
});
afterAll(() => stack?.stop());

const as = (t: Tenant) => ({ token: t.token, tenantId: t.id });

describe("video picker", () => {
  it("lists only the caller's own videos", async () => {
    const res = await call(stack.admin, "GET", "/tenant/media/evs/videos", as(b));
    expect(res.status, res.text).toBe(200);
    const ids = res.body.data.items.map((v: { id: string }) => v.id);
    expect(ids).toContain(videoB);
    expect(ids).not.toContain(videoA);
  });

  it("search cannot reach another tenant's video", async () => {
    const res = await call(stack.admin, "GET", `/tenant/media/evs/videos?q=${videoA}`, as(b));
    expect(res.body.data.items).toEqual([]);
    expect(res.body.data.total).toBe(0);
  });
});

describe("resolve and preview", () => {
  it("resolves and previews the caller's own video", async () => {
    const own = await call(stack.admin, "POST", "/tenant/media/resolve", { ...as(a), body: { provider: "EVS", videoKey: videoA } });
    expect(own.status, own.text).toBe(200);
  });

  it("answers another tenant's video exactly like a missing one", async () => {
    const body = (id: string) => ({ provider: "EVS", videoKey: id });
    for (const path of ["/tenant/media/resolve", "/tenant/media/preview"]) {
      const foreign = await call(stack.admin, "POST", path, { ...as(b), body: body(videoA) });
      const missing = await call(stack.admin, "POST", path, { ...as(b), body: body(`evs_none_${short()}`) });
      expect(foreign.status, path).toBe(404);
      expect(missing.status, path).toBe(404);
      expect(foreign.body.error.message).toBe(missing.body.error.message);
    }
  });

  it("does not own-check external sources", async () => {
    const res = await call(stack.admin, "POST", "/tenant/media/preview", {
      ...as(b),
      body: { provider: "YOUTUBE", videoKey: "dQw4w9WgXcQ" },
    });
    expect(res.status, res.text).toBe(200);
  });
});

describe("attach", () => {
  it("refuses to attach another tenant's video to a lecture, and allows its own", async () => {
    const course = await seedCourse(stack.db, b.id, { videos: [{ provider: "HLS", key: "https://video.example.com/x.m3u8" }] });
    const lesson = await stack.db.selectFrom("lectures").select("lesson_id").where("id", "=", course.lectureIds[0]).executeTakeFirstOrThrow();
    const url = `/tenant/courses/${course.id}/lessons/${lesson.lesson_id}/lecture`;

    const stolen = await call(stack.admin, "PUT", url, { ...as(b), body: { video_provider: "EVS", video_key: videoA } });
    expect(stolen.status, stolen.text).toBe(404);
    const row = await stack.db.selectFrom("lectures").select(["video_provider", "video_key"]).where("id", "=", course.lectureIds[0]).executeTakeFirstOrThrow();
    expect(row.video_provider).toBe("HLS");

    const own = await call(stack.admin, "PUT", url, { ...as(b), body: { video_provider: "EVS", video_key: videoB } });
    expect(own.status, own.text).toBeLessThan(300);
  });

  it("bulk attach reports another tenant's video as failed and attaches nothing for it", async () => {
    const course = await seedCourse(stack.db, b.id, {});
    const res = await call(stack.admin, "POST", `/tenant/courses/${course.id}/videos/bulk-attach`, {
      ...as(b),
      body: { items: [{ video_id: videoA }, { video_id: videoB }] },
    });
    expect(res.status, res.text).toBeLessThan(300);
    const data = res.body.data;
    expect(data.attachedCount).toBe(1);
    expect(data.failed.map((f: { video_id: string }) => f.video_id)).toEqual([videoA]);
    const keys = await stack.db.selectFrom("lectures").select("video_key").where("course_id", "=", course.id).execute();
    expect(keys.map((k) => k.video_key)).toEqual([videoB]);
  });
});
