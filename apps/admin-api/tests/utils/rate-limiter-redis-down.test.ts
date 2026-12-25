/** F-18: when Redis is unreachable the limiter refuses the request (503); it never counts in memory. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const getRedisClient = vi.fn();
vi.mock("../../src/lib/redis", () => ({ getRedisClient: (...a: unknown[]) => getRedisClient(...a) }));

import { RateLimiter, resetRateLimiterCircuit } from "../../src/utils/rate-limiter";

beforeEach(() => {
  getRedisClient.mockReset();
  resetRateLimiterCircuit();
});

describe("limiter with Redis unavailable", () => {
  it("fails closed with a 503, never letting the request through", async () => {
    getRedisClient.mockRejectedValue(new Error("ECONNREFUSED"));
    const limiter = new RateLimiter({ label: "down", max: 1000, windowMs: 60_000 });
    await expect(limiter.consume("x")).rejects.toMatchObject({ statusCode: 503 });
  });

  it("answers 503 immediately for a few seconds instead of retrying Redis on every request", async () => {
    getRedisClient.mockRejectedValue(new Error("ECONNREFUSED"));
    const limiter = new RateLimiter({ label: "down", max: 1000, windowMs: 60_000 });
    await expect(limiter.consume("a")).rejects.toMatchObject({ statusCode: 503 });
    await expect(limiter.consume("b")).rejects.toMatchObject({ statusCode: 503 });
    expect(getRedisClient).toHaveBeenCalledTimes(1);
  });

  it("fails closed when Redis hangs", async () => {
    vi.useFakeTimers();
    try {
      getRedisClient.mockReturnValue(new Promise(() => undefined));
      const limiter = new RateLimiter({ label: "hang", max: 1000, windowMs: 60_000 });
      const attempt = expect(limiter.consume("x")).rejects.toMatchObject({ statusCode: 503 });
      await vi.advanceTimersByTimeAsync(1_500);
      await attempt;
    } finally {
      vi.useRealTimers();
    }
  });

  it("an empty key is not counted", async () => {
    const limiter = new RateLimiter({ label: "empty", max: 1, windowMs: 60_000 });
    await expect(limiter.consume("")).resolves.toBeUndefined();
    expect(getRedisClient).not.toHaveBeenCalled();
  });
});
