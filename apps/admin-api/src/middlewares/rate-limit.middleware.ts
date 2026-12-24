import type { NextFunction, Request, RequestHandler, Response } from "express";
import config from "../config";
import { RateLimitedError, RateLimiter } from "../utils/rate-limiter";

/**
 * Brute-force guards for the public staff auth routes (login, signup, password reset, OTP).
 * Each route gets its own counters: one per client IP and, when the body carries an email, one
 * per address, so a single attacker cannot spray many accounts and many IPs cannot hammer one.
 *
 * Counters live in Redis, so the limit holds across every worker and task. If Redis is down the
 * request is refused with a 503 rather than counted in memory (finding F-18).
 */
const emailOf = (req: Request): string => {
  const raw = (req.body as { email?: unknown } | undefined)?.email;
  return typeof raw === "string" ? raw.trim().toLowerCase() : "";
};

function guard(limiter: RateLimiter, what: string, keyOf: (req: Request) => string): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      await limiter.consume(keyOf(req));
    } catch (err) {
      if (err instanceof RateLimitedError) {
        res.setHeader("Retry-After", String(err.retryAfterSeconds));
        return next(new RateLimitedError(err.retryAfterSeconds, `Too many ${what} attempts. Try again later.`));
      }
      return next(err);
    }
    next();
  };
}

/** Per-IP limit only (for routes without an email in the body). */
export function ipRateLimit(label: string, what: string, max: number, windowMs: number): RequestHandler {
  return guard(new RateLimiter({ label, max, windowMs }), what, (req) => `${req.path}|ip:${req.ip ?? "unknown"}`);
}

export function authRateLimit(
  what: string,
  { perIp = config.AUTH_RATE_LIMIT_PER_IP, perEmail = config.AUTH_RATE_LIMIT_PER_EMAIL } = {}
): RequestHandler[] {
  const windowMs = config.AUTH_RATE_LIMIT_WINDOW_MS;
  const label = what.replace(/\s+/g, "-");
  return [
    guard(new RateLimiter({ label: `${label}-ip`, max: perIp, windowMs }), what, (req) => `${req.path}|ip:${req.ip ?? "unknown"}`),
    guard(new RateLimiter({ label: `${label}-email`, max: perEmail, windowMs }), what, (req) => {
      const email = emailOf(req);
      return email ? `${req.path}|email:${email}` : "";
    }),
  ];
}
