import config from "../config";
import { openSecret, sealSecret } from "./crypto";

/**
 * Tenant payment gateway credentials are stored as one sealed JSON blob
 * (AES-256-GCM, `enc:v1:` prefix, key CREDENTIALS_ENCRYPTION_KEY). learner-api
 * reads them with the same key and format. Never log inputs or outputs.
 */
export function encryptCredentials(plain: Record<string, unknown>): string {
  if (!config.CREDENTIALS_ENCRYPTION_KEY) {
    throw new Error("CREDENTIALS_ENCRYPTION_KEY is not set");
  }
  return sealSecret(JSON.stringify(plain));
}

/** Decrypt a value produced by encryptCredentials. Never log the result. */
export function decryptCredentials(stored: string): Record<string, unknown> {
  return JSON.parse(openSecret(stored)) as Record<string, unknown>;
}

/**
 * True when the sealed credentials hold a non-blank webhook_secret. Returns
 * false (never throws) for an empty, legacy or unreadable value.
 */
export function hasWebhookSecret(stored: unknown): boolean {
  // Stored as `{ cipher }` (a bare string is also accepted, as learner-api does).
  const cipher =
    typeof stored === "string"
      ? stored
      : stored && typeof stored === "object" ? (stored as { cipher?: unknown }).cipher : null;
  if (typeof cipher !== "string" || !cipher) return false;
  try {
    const secret = decryptCredentials(cipher).webhook_secret;
    return typeof secret === "string" && secret.trim().length > 0;
  } catch {
    return false;
  }
}
