import assert from "node:assert/strict";
import test from "node:test";

import { generateOtpCode, hashOtpCode, otpCodeMatches } from "../src/utils/otp-code";

test("codes have the requested length, no leading zero, and never touch Math.random", () => {
  const original = Math.random;
  Math.random = () => {
    throw new Error("Math.random must not be used for one-time codes");
  };
  try {
    const seen = new Set<string>();
    for (let i = 0; i < 2000; i++) {
      const code = generateOtpCode(6);
      assert.match(code, /^[1-9]\d{5}$/);
      seen.add(code);
    }
    assert.ok(seen.size > 1900, "codes should be well spread");
  } finally {
    Math.random = original;
  }
});

test("rejects a length outside 4 to 10", () => {
  assert.throws(() => generateOtpCode(3));
  assert.throws(() => generateOtpCode(11));
  assert.throws(() => generateOtpCode(Number.NaN));
});

test("the stored hash hides the code and is bound to its row", () => {
  const hash = hashOtpCode("OTP_1", "123456");
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.ok(!hash.includes("123456"));
  assert.notEqual(hash, hashOtpCode("OTP_2", "123456"));
  assert.ok(otpCodeMatches("OTP_1", "123456", hash));
  assert.ok(!otpCodeMatches("OTP_1", "654321", hash));
  assert.ok(!otpCodeMatches("OTP_2", "123456", hash));
});

test("a plaintext or malformed stored value never matches", () => {
  assert.ok(!otpCodeMatches("OTP_1", "123456", "123456"));
  assert.ok(!otpCodeMatches("OTP_1", "123456", ""));
  assert.ok(!otpCodeMatches("OTP_1", "123456", "zz"));
});
