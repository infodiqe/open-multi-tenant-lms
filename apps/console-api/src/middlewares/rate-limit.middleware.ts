import { NextFunction, Request, Response } from "express";
import config from "../config";
import { RateLimitedError, RateLimiter } from "../utils/rate-limiter";

/**
 * Brute-force guard for operator login: one counter per client IP and one per email address.
 * Counters live in Redis, so the limit holds across every worker and task. If Redis is down the
 * login is refused with a 503 rather than counted in memory (finding F-18).
 */
const windowMs = config.AUTH_RATE_LIMIT_WINDOW_MS;
const ipLimiter = new RateLimiter({ label: "login-ip", max: config.AUTH_RATE_LIMIT_PER_IP, windowMs });
const emailLimiter = new RateLimiter({ label: "login-email", max: config.AUTH_RATE_LIMIT_PER_EMAIL, windowMs });

export const loginRateLimit = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const rawEmail = (req.body as { email?: unknown } | undefined)?.email;
  const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
  try {
    await ipLimiter.consume(`ip:${req.ip ?? "unknown"}`);
    if (email) await emailLimiter.consume(`email:${email}`);
  } catch (err) {
    if (err instanceof RateLimitedError) res.setHeader("Retry-After", String(err.retryAfterSeconds));
    throw err;
  }
  next();
};
