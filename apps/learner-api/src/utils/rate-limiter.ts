/**
 * Fixed-window rate limiter backed by Redis, shared by every worker and task of this API
 * (finding F-18). It is used on the unauthenticated credential endpoints.
 *
 * - One atomic Lua script does INCR + PEXPIRE, so a crash between the two can never leave a
 *   counter without an expiry (which would lock a client out for good). A counter that somehow
 *   has no TTL is given one on the next hit.
 * - It FAILS CLOSED: if Redis cannot be reached the request is refused with a 503. Counting in
 *   process memory instead would multiply every limit by the number of processes and let an
 *   attacker restart-spray, which is the failure this replaces.
 * - After a failure the limiter answers 503 immediately for a few seconds instead of making
 *   every sign-in wait for the Redis timeout.
 */
import config from "../config";
import { ServiceUnavailableError } from "../errors/service-unavailable.error";
import { TooManyRequestsError } from "../errors/too-many-request.error";
import { getRedisClient } from "../lib/redis";
import logger from "./logger";

/** Part of every Redis key, so the three APIs never share counters. */
const SERVICE = "learner";

const REDIS_TIMEOUT_MS = 1_000;
const REDIS_RETRY_AFTER_MS = 5_000;
let redisDownUntil = 0;

const HIT_SCRIPT = `
local count = redis.call('INCR', KEYS[1])
local ttl = redis.call('PTTL', KEYS[1])
if count == 1 or ttl < 0 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return { count, ttl }
`;

export class RateLimitedError extends TooManyRequestsError {
  constructor(public readonly retryAfterSeconds: number, message?: string) {
    super();
    if (message) this.message = message;
    Object.setPrototypeOf(this, RateLimitedError.prototype);
  }
}

export interface RateLimiterOptions {
  /** Events allowed per window. */
  max: number;
  /** Window length in ms. */
  windowMs: number;
  /** Stable, unique name of this limiter (part of the Redis key). */
  label: string;
}

function withTimeout<T>(work: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  return Promise.race([
    work,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("redis timeout")), REDIS_TIMEOUT_MS);
    }),
  ]).finally(() => clearTimeout(timer));
}

export class RateLimiter {
  private readonly max: number;
  private readonly windowMs: number;
  private readonly label: string;

  constructor(opts: RateLimiterOptions) {
    this.max = opts.max;
    this.windowMs = opts.windowMs;
    this.label = opts.label;
  }

  /**
   * Count one event for `key`. Throws RateLimitedError (429) over the limit and
   * ServiceUnavailableError (503) when the counter store is unreachable.
   */
  async consume(key: string): Promise<void> {
    if (!key) return;
    if (Date.now() < redisDownUntil) throw new ServiceUnavailableError("Sign-in is temporarily unavailable. Please try again shortly.");

    let count: number;
    let ttlMs: number;
    try {
      const client = await withTimeout(getRedisClient());
      const redisKey = `${config.CACHE_BUS_PREFIX}rl:${SERVICE}:${this.label}:${key}`;
      const reply = (await withTimeout(
        client.eval(HIT_SCRIPT, { keys: [redisKey], arguments: [String(this.windowMs)] }),
      )) as [number, number];
      [count, ttlMs] = reply;
    } catch (err) {
      redisDownUntil = Date.now() + REDIS_RETRY_AFTER_MS;
      // Do not log the Redis error text: it can echo the key (email / token) used
      // on forgot-password and reset-password limiters (CodeQL js/clear-text-logging).
      const kind = err instanceof Error ? err.name : "Error";
      logger.error(`[rate-limit] Redis unavailable for ${this.label} (${kind}), refusing the request`);
      throw new ServiceUnavailableError("Sign-in is temporarily unavailable. Please try again shortly.");
    }
    if (count > this.max) throw new RateLimitedError(Math.max(1, Math.ceil(ttlMs / 1000)));
  }
}

/** Test hook: forget a recorded Redis failure. */
export function resetRateLimiterCircuit(): void {
  redisDownUntil = 0;
}
