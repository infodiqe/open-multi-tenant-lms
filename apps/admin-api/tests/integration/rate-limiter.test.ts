/**
 * Redis-backed sign-in limiter (F-18), for the copy in each of the three APIs: the count is
 * shared between separate OS processes, every counter gets an expiry (even one that lost it),
 * and the limit holds under parallel requests.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

import { createClient } from "redis";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { clearRateLimitCounters } from "./support/stack";

const APPS = ["admin-api", "learner-api", "console-api"] as const;
const ROOT = path.resolve(__dirname, "../../../..");
const redis = createClient({
  socket: { host: process.env.REDIS_HOST ?? "127.0.0.1", port: Number(process.env.REDIS_PORT ?? 6379) },
  database: Number(process.env.REDIS_DB ?? 0),
});

beforeAll(async () => {
  redis.on("error", () => undefined);
  await redis.connect();
  await clearRateLimitCounters();
});
afterAll(async () => {
  await redis.quit();
});

const load = (app: string) => import(`../../../${app}/src/utils/rate-limiter`) as Promise<typeof import("../../src/utils/rate-limiter")>;
const uniq = () => `k-${Math.random().toString(36).slice(2)}`;

describe.each(APPS)("%s rate limiter", (app) => {
  it("counts across separate processes", async () => {
    const { RateLimiter } = await load(app);
    const label = `xproc-${app}`;
    const key = uniq();
    // A second OS process makes 3 attempts; this one makes the rest. Limit is 5.
    const script = `
      const { RateLimiter } = require(${JSON.stringify(path.join(ROOT, "apps", app, "src/utils/rate-limiter"))});
      const l = new RateLimiter({ label: ${JSON.stringify(label)}, max: 5, windowMs: 60000 });
      (async () => { for (let i = 0; i < 3; i++) await l.consume(${JSON.stringify(key)}); process.exit(0); })().catch((e) => { console.error(e); process.exit(1); });
    `;
    execFileSync(process.execPath, ["--import", "tsx", "-e", script], {
      cwd: path.join(ROOT, "apps", app),
      env: process.env,
      stdio: "pipe",
    });
    const mine = new RateLimiter({ label, max: 5, windowMs: 60_000 });
    await mine.consume(key); // 4th overall
    await mine.consume(key); // 5th overall
    await expect(mine.consume(key)).rejects.toMatchObject({ statusCode: 429 }); // 6th
  }, 30_000);

  it("expires every counter, and repairs one that lost its expiry", async () => {
    const { RateLimiter } = await load(app);
    const label = `ttl-${app}`;
    const key = uniq();
    const limiter = new RateLimiter({ label, max: 3, windowMs: 30_000 });
    await limiter.consume(key);
    const [redisKey] = await redis.keys(`*:rl:*:${label}:${key}`);
    expect(await redis.pTTL(redisKey)).toBeGreaterThan(0);

    // A counter with no TTL (crash between INCR and PEXPIRE in a naive limiter) would lock the key out for good.
    await redis.persist(redisKey);
    expect(await redis.pTTL(redisKey)).toBe(-1);
    await limiter.consume(key);
    expect(await redis.pTTL(redisKey)).toBeGreaterThan(0);
  });

  it("allows exactly `max` of many parallel attempts and reports Retry-After", async () => {
    const { RateLimiter } = await load(app);
    const limiter = new RateLimiter({ label: `par-${app}`, max: 5, windowMs: 45_000 });
    const key = uniq();
    const results = await Promise.allSettled(Array.from({ length: 25 }, () => limiter.consume(key)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(5);
    const rejected = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(rejected.reason).toMatchObject({ statusCode: 429 });
    expect(rejected.reason.retryAfterSeconds).toBeGreaterThan(0);
    expect(rejected.reason.retryAfterSeconds).toBeLessThanOrEqual(45);
  });

  it("keeps different labels and keys apart", async () => {
    const { RateLimiter } = await load(app);
    const a = new RateLimiter({ label: `sep-a-${app}`, max: 1, windowMs: 30_000 });
    const b = new RateLimiter({ label: `sep-b-${app}`, max: 1, windowMs: 30_000 });
    const key = uniq();
    await a.consume(key);
    await b.consume(key);
    await a.consume(uniq());
    await expect(a.consume(key)).rejects.toMatchObject({ statusCode: 429 });
  });
});

describe("the three copies of the limiter", () => {
  it("are identical apart from their service name, so a fix cannot reach only one API", () => {
    const text = (app: string) =>
      readFileSync(path.join(ROOT, "apps", app, "src/utils/rate-limiter.ts"), "utf8").replace(/const SERVICE = "[a-z]+";/, "const SERVICE = \"x\";");
    expect(text("learner-api")).toBe(text("admin-api"));
    expect(text("console-api")).toBe(text("admin-api"));
  });
});
