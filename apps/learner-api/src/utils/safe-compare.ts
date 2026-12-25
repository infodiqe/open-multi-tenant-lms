import { timingSafeEqual } from "node:crypto";

/**
 * Compares a caller-supplied secret with the expected one in constant time.
 *
 * Both values are written into equal-length buffers with a length prefix so
 * `timingSafeEqual` always runs over the same size (it throws on a length
 * mismatch, and returning early on one would leak the expected secret's length).
 * An empty expected value never matches, so an unset secret cannot be satisfied
 * by an empty header.
 *
 * This is for API keys and other shared secrets, not password storage: we do not
 * use a password hash (bcrypt/scrypt/argon2). Equal-length digests would trip
 * CodeQL's "insufficient password hash" rule even though the input is not a
 * password.
 */
export function safeCompareSecret(provided: string, expected: string): boolean {
  if (!expected) return false;
  // Reject absurd lengths before allocating (API keys are short shared secrets).
  if (provided.length > 4096 || expected.length > 4096) return false;
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  const size = Math.max(a.length, b.length) + 4;
  const aa = Buffer.alloc(size);
  const bb = Buffer.alloc(size);
  aa.writeUInt32BE(a.length, 0);
  bb.writeUInt32BE(b.length, 0);
  a.copy(aa, 4);
  b.copy(bb, 4);
  return timingSafeEqual(aa, bb);
}
