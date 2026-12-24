/**
 * Razorpay webhook dedupe ids must be stable across retries (P0-05, F-07).
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { razorpayDedupeId } from "../src/services/payment/razorpay-event-id";

describe("razorpayDedupeId", () => {
  const body = JSON.stringify({ event: "payment.captured", payload: {} });

  it("prefers the x-razorpay-event-id header", () => {
    assert.equal(razorpayDedupeId("evt_header", "evt_body", body), "evt_header");
  });

  it("falls back to an id in the body", () => {
    assert.equal(razorpayDedupeId("", "evt_body", body), "evt_body");
  });

  it("falls back to a hash of the body that is the same on every retry", () => {
    const first = razorpayDedupeId("", undefined, body);
    const retry = razorpayDedupeId("", undefined, body);
    assert.equal(first, retry);
    assert.match(first, /^body-sha256-[0-9a-f]{64}$/);
  });

  it("gives different events different ids", () => {
    const other = JSON.stringify({ event: "payment.failed", payload: {} });
    assert.notEqual(razorpayDedupeId("", undefined, body), razorpayDedupeId("", undefined, other));
  });
});
