-- F-03: one-time codes were stored in plain text. From this release the `code`
-- column holds an HMAC of the code (see apps/*/src/utils/otp-code.ts).
--
-- Existing rows hold plaintext codes, so remove them rather than leave them
-- readable. Codes are short-lived (15 minutes) and nothing reads spent rows, so
-- the only effect is that a code requested just before the upgrade must be
-- requested again.
DELETE FROM "tenant_otp_codes";
DELETE FROM "tenant_admin_otp_codes";
DELETE FROM "tenant_admin_signup_otp_codes";

COMMENT ON COLUMN "tenant_otp_codes"."code" IS 'HMAC-SHA256 of the code bound to the row id, never the code itself';
COMMENT ON COLUMN "tenant_admin_otp_codes"."code" IS 'HMAC-SHA256 of the code bound to the row id, never the code itself';
COMMENT ON COLUMN "tenant_admin_signup_otp_codes"."code" IS 'HMAC-SHA256 of the code bound to the row id, never the code itself';
