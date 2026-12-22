import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Compares a caller-supplied secret with the expected one in constant time.
 *
 * Both values are hashed first so the comparison always runs over equal-length
 * buffers: `timingSafeEqual` throws on a length mismatch, and returning early on
 * one would leak the expected secret's length. An empty expected value never
 * matches, so an unset secret cannot be satisfied by an empty header.
 */
export function safeCompareSecret(provided: string, expected: string): boolean {
  if (!expected) return false;
  const a = createHash("sha256").update(provided, "utf8").digest();
  const b = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(a, b);
}
