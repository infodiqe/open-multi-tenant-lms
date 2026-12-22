/**
 * safeCompareSecret: constant-time comparison used for the internal API key
 * (P0-02, finding F-16).
 */

import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";

import { safeCompareSecret } from "../src/utils/safe-compare";

describe("safeCompareSecret", () => {
  // Generated per run, so no key-like literal lives in the repo.
  const secret = randomBytes(24).toString("hex");

  it("accepts the exact secret", () => {
    assert.equal(safeCompareSecret(secret, secret), true);
  });

  it("rejects a different secret of the same length", () => {
    const other = secret.slice(0, -1) + (secret.endsWith("0") ? "1" : "0");
    assert.equal(other.length, secret.length);
    assert.equal(safeCompareSecret(other, secret), false);
  });

  it("rejects shorter and longer values without throwing", () => {
    assert.equal(safeCompareSecret(secret.slice(0, 5), secret), false);
    assert.equal(safeCompareSecret(secret + "x", secret), false);
  });

  it("rejects an empty value", () => {
    assert.equal(safeCompareSecret("", secret), false);
  });

  it("never matches when the expected secret is unset", () => {
    assert.equal(safeCompareSecret("", ""), false);
    assert.equal(safeCompareSecret("anything", ""), false);
  });
});
