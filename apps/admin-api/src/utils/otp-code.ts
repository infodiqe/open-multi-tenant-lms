import { createHmac, hkdfSync, randomInt, timingSafeEqual } from "node:crypto";
import config from "../config";

/**
 * One-time code handling (finding F-03).
 *
 * - Codes come from crypto.randomInt, never Math.random.
 * - Only an HMAC of the code is stored (in the `code` column), keyed with a
 *   server pepper and bound to the row id, so a database read does not reveal a
 *   live code and a hash cannot be replayed on another row.
 * - The pepper is OTP_PEPPER when set, else derived with HKDF from
 *   CREDENTIALS_ENCRYPTION_KEY (already required in production).
 */

const MIN_LENGTH = 4;
const MAX_LENGTH = 10; // 10^10 stays below randomInt's 2^48 range limit

let cachedPepper: Buffer | undefined;
function pepper(): Buffer {
  if (cachedPepper) return cachedPepper;
  const explicit = process.env.OTP_PEPPER;
  cachedPepper = explicit
    ? Buffer.from(explicit, "utf8")
    : Buffer.from(hkdfSync("sha256", config.CREDENTIALS_ENCRYPTION_KEY, "", "mtlms-otp-pepper-v1", 32));
  return cachedPepper;
}

/** A numeric code of `length` digits with no leading zero. */
export function generateOtpCode(length: number): string {
  if (!Number.isInteger(length) || length < MIN_LENGTH || length > MAX_LENGTH) {
    throw new Error(`OTP_LENGTH must be an integer from ${MIN_LENGTH} to ${MAX_LENGTH}`);
  }
  return String(randomInt(10 ** (length - 1), 10 ** length));
}

/** HMAC-SHA256 of the code, bound to the OTP row id. Hex. */
export function hashOtpCode(otpId: string, code: string): string {
  return createHmac("sha256", pepper()).update(`otp:v1:${otpId}:${code}`).digest("hex");
}

/** Constant-time check of a submitted code against a stored hash. */
export function otpCodeMatches(otpId: string, submitted: string, storedHash: string): boolean {
  const a = Buffer.from(hashOtpCode(otpId, String(submitted)), "hex");
  const b = Buffer.from(storedHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}
