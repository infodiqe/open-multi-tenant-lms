import { expect, it as test } from "vitest";

import { generateOtpCode, hashOtpCode, otpCodeMatches } from "../../src/utils/otp-code";

test("codes have the requested length, no leading zero, and never touch Math.random", () => {
  const original = Math.random;
  Math.random = () => {
    throw new Error("Math.random must not be used for one-time codes");
  };
  try {
    const seen = new Set<string>();
    for (let i = 0; i < 2000; i++) {
      const code = generateOtpCode(6);
      expect(code).toMatch(/^[1-9]\d{5}$/);
      seen.add(code);
    }
    expect(seen.size).toBeGreaterThan(1900);
  } finally {
    Math.random = original;
  }
});

test("rejects a length outside 4 to 10", () => {
  expect(() => generateOtpCode(3)).toThrow();
  expect(() => generateOtpCode(11)).toThrow();
  expect(() => generateOtpCode(Number.NaN)).toThrow();
});

test("the stored hash hides the code and is bound to its row", () => {
  const hash = hashOtpCode("OTP_1", "123456");
  expect(hash).toMatch(/^[0-9a-f]{64}$/);
  expect(hash).not.toContain("123456");
  expect(hash).not.toBe(hashOtpCode("OTP_2", "123456"));
  expect(otpCodeMatches("OTP_1", "123456", hash)).toBe(true);
  expect(otpCodeMatches("OTP_1", "654321", hash)).toBe(false);
  expect(otpCodeMatches("OTP_2", "123456", hash)).toBe(false);
});

test("a plaintext or malformed stored value never matches", () => {
  expect(otpCodeMatches("OTP_1", "123456", "123456")).toBe(false);
  expect(otpCodeMatches("OTP_1", "123456", "")).toBe(false);
  expect(otpCodeMatches("OTP_1", "123456", "zz")).toBe(false);
});
