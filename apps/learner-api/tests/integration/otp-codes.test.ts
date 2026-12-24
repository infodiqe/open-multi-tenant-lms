/**
 * Learner one-time codes (F-03): generated with crypto, stored only as an HMAC, capped at
 * OTP_MAX_ATTEMPTS guesses per code (atomically), deleted on use, and limited per hour.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createTenant, short, uid, type Tenant } from "../../../admin-api/tests/integration/support/fixtures";
import { startStack, type Stack } from "../../../admin-api/tests/integration/support/stack";

let stack: Stack;
let tenant: Tenant;
let otpService: typeof import("../../src/services/otp.service").default;
const emailed: { to: string; code: string }[] = [];

beforeAll(async () => {
  stack = await startStack();
  tenant = await createTenant(stack.db, "otp");
  const email = (await import("../../src/services/email.service")).default;
  vi.spyOn(email, "sendOtpEmail").mockImplementation(async (_tenantId, to, code) => {
    emailed.push({ to, code });
  });
  otpService = (await import("../../src/services/otp.service")).default;
});
afterAll(() => stack?.stop());

const newIdentifier = () => `learner-${short()}@example.com`;
const send = (to: string) => otpService.sendOtp(tenant.id, to, "email", "Acme");
const lastCode = (to: string) => emailed.filter((e) => e.to === to).at(-1)!.code;
const rows = (to: string) => stack.db.selectFrom("tenant_otp_codes").selectAll().where("tenant_id", "=", tenant.id).where("identifier", "=", to).orderBy("created_at").execute();
const wrongCode = (code: string) => (code === "000000" ? "111111" : "000000");

describe("learner one-time codes", () => {
  it("emails a 6-digit code but stores only its HMAC", async () => {
    const to = newIdentifier();
    await send(to);
    const code = lastCode(to);
    expect(code).toMatch(/^[1-9]\d{5}$/);
    const [row] = await rows(to);
    expect(row.code).toMatch(/^[0-9a-f]{64}$/);
    expect(row.code).not.toContain(code);
    expect(await stack.db.selectFrom("tenant_otp_codes").select("id").where("code", "=", code).execute()).toHaveLength(0);
  });

  it("accepts the right code once and deletes it", async () => {
    const to = newIdentifier();
    await send(to);
    expect(await otpService.verifyOtp(tenant.id, to, "email", lastCode(to))).toBe(true);
    expect(await rows(to)).toHaveLength(0);
    await expect(otpService.verifyOtp(tenant.id, to, "email", lastCode(to))).rejects.toThrow(/No valid OTP/);
  });

  it("locks a code after five wrong guesses, even for the right code", async () => {
    const to = newIdentifier();
    await send(to);
    const code = lastCode(to);
    for (let i = 0; i < 5; i++) await expect(otpService.verifyOtp(tenant.id, to, "email", wrongCode(code))).rejects.toThrow(/Invalid OTP/);
    await expect(otpService.verifyOtp(tenant.id, to, "email", code)).rejects.toThrow(/Too many verification attempts/);
    expect((await rows(to))[0].attempts).toBe(5);
  });

  it("holds the attempt cap under parallel guesses", async () => {
    const to = newIdentifier();
    await send(to);
    const bad = wrongCode(lastCode(to));
    const results = await Promise.allSettled(Array.from({ length: 20 }, () => otpService.verifyOtp(tenant.id, to, "email", bad)));
    const invalid = results.filter((r) => r.status === "rejected" && /Invalid OTP/.test(String(r.reason))).length;
    expect(invalid).toBe(5);
    expect((await rows(to))[0].attempts).toBe(5);
  });

  it("lets only one of two simultaneous correct submissions through", async () => {
    const to = newIdentifier();
    await send(to);
    const code = lastCode(to);
    const results = await Promise.allSettled([otpService.verifyOtp(tenant.id, to, "email", code), otpService.verifyOtp(tenant.id, to, "email", code)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });

  it("does not accept a legacy plaintext row", async () => {
    const to = newIdentifier();
    await stack.db.insertInto("tenant_otp_codes").values({ id: uid("OT"), tenant_id: tenant.id, identifier: to, code: "123456", channel: "email", expires_at: new Date(Date.now() + 600_000), verified: false, attempts: 0, created_at: new Date() }).execute();
    await expect(otpService.verifyOtp(tenant.id, to, "email", "123456")).rejects.toThrow(/Invalid OTP/);
  });

  it("limits codes per identifier per hour", async () => {
    const to = newIdentifier();
    for (let i = 0; i < 5; i++) {
      await send(to);
      // Step past the one-per-minute limit without waiting.
      await stack.db.updateTable("tenant_otp_codes").set({ created_at: new Date(Date.now() - (5 - i) * 120_000) }).where("identifier", "=", to).execute();
    }
    await expect(send(to)).rejects.toThrow(/Too many codes requested/);
  });
});
