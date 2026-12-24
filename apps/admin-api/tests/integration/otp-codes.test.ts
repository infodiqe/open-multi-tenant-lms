/**
 * Tenant-admin one-time codes (F-03): generated with crypto, stored only as an HMAC, capped at
 * OTP_MAX_ATTEMPTS guesses per code (atomically), deleted on use, and limited per hour.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createTenant, short, type Tenant } from "./support/fixtures";
import { startStack, type Stack } from "./support/stack";

let stack: Stack;
let tenant: Tenant;
let otpService: typeof import("../../src/services/otp.service").default;
const emailed: { to: string; code: string }[] = [];

beforeAll(async () => {
  stack = await startStack();
  tenant = await createTenant(stack.db, "otp");
  const notification = (await import("../../src/services/notification.service")).default;
  vi.spyOn(notification, "sendCustomEmail").mockImplementation(async (to: string, _subject: string, html: string) => {
    emailed.push({ to, code: /<strong[^>]*>(\d+)<\/strong>/.exec(html)![1] });
  });
  otpService = (await import("../../src/services/otp.service")).default;
});
afterAll(() => stack?.stop());

const user = () => tenant.ownerId;
const to = () => tenant.ownerEmail;
const lastCode = () => emailed.at(-1)!.code;
const rows = () => stack.db.selectFrom("tenant_admin_otp_codes").selectAll().where("user_id", "=", user()).orderBy("created_at").execute();
const reset = () => stack.db.deleteFrom("tenant_admin_otp_codes").where("user_id", "=", user()).execute();
const wrongCode = (code: string) => (code === "000000" ? "111111" : "000000");

describe("tenant-admin one-time codes", () => {
  it("emails a 6-digit code but stores only its HMAC", async () => {
    await reset();
    await otpService.sendOtp(user(), to(), "email");
    const code = lastCode();
    expect(code).toMatch(/^[1-9]\d{5}$/);
    const [row] = await rows();
    expect(row.code).toMatch(/^[0-9a-f]{64}$/);
    expect(await stack.db.selectFrom("tenant_admin_otp_codes").select("id").where("code", "=", code).execute()).toHaveLength(0);
  });

  it("accepts the right code once and deletes it", async () => {
    await reset();
    await otpService.sendOtp(user(), to(), "email");
    expect(await otpService.verifyOtp(user(), to(), "email", lastCode())).toBe(true);
    expect(await rows()).toHaveLength(0);
    await expect(otpService.verifyOtp(user(), to(), "email", lastCode())).rejects.toThrow(/No valid OTP/);
  });

  it("locks a code after five wrong guesses, even for the right code", async () => {
    await reset();
    await otpService.sendOtp(user(), to(), "email");
    const code = lastCode();
    for (let i = 0; i < 5; i++) await expect(otpService.verifyOtp(user(), to(), "email", wrongCode(code))).rejects.toThrow(/Invalid OTP/);
    await expect(otpService.verifyOtp(user(), to(), "email", code)).rejects.toThrow(/Too many verification attempts/);
  });

  it("holds the attempt cap under parallel guesses", async () => {
    await reset();
    await otpService.sendOtp(user(), to(), "email");
    const bad = wrongCode(lastCode());
    const results = await Promise.allSettled(Array.from({ length: 20 }, () => otpService.verifyOtp(user(), to(), "email", bad)));
    expect(results.filter((r) => r.status === "rejected" && /Invalid OTP/.test(String(r.reason)))).toHaveLength(5);
  });

  it("lets only one of two simultaneous correct submissions through", async () => {
    await reset();
    await otpService.sendOtp(user(), to(), "email");
    const code = lastCode();
    const results = await Promise.allSettled([otpService.verifyOtp(user(), to(), "email", code), otpService.verifyOtp(user(), to(), "email", code)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });

  it("limits codes per identifier per hour", async () => {
    await reset();
    for (let i = 0; i < 5; i++) {
      await otpService.sendOtp(user(), to(), "email");
      await stack.db.updateTable("tenant_admin_otp_codes").set({ created_at: new Date(Date.now() - (5 - i) * 120_000) }).where("user_id", "=", user()).execute();
    }
    await expect(otpService.sendOtp(user(), to(), "email")).rejects.toThrow(/Too many codes requested/);
  });
});
