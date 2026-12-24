import { createHash } from "node:crypto";

/**
 * The id used to deduplicate a Razorpay webhook event: the x-razorpay-event-id
 * header, else an id in the body, else a SHA-256 of the raw body. Never
 * time-based, so a retried delivery of the same event always maps to the same id
 * (finding F-07).
 */
export function razorpayDedupeId(
  eventIdHeader: string,
  bodyId: string | undefined,
  rawBody: string
): string {
  if (eventIdHeader) return eventIdHeader;
  if (bodyId) return bodyId;
  return `body-sha256-${createHash("sha256").update(rawBody, "utf8").digest("hex")}`;
}
