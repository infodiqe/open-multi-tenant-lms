/**
 * Read-only audit for P0-05 (F-07): list active self-managed payment
 * connections whose sealed credentials have no webhook_secret. Those
 * connections can no longer take payments, so the tenants must re-enter their
 * credentials. Prints tenant id, provider and connection id only, never any
 * credential value.
 *
 * Run from apps/admin-api against the target database:
 *   npx tsx scripts/audit-gateway-webhook-secrets.ts
 */
import { db } from "../src/db/connection";
import { hasWebhookSecret } from "../src/utils/credential-encryption";

async function main() {
  const rows = await db
    .selectFrom("tenant_gateway_connections as c")
    .innerJoin("billing_providers as p", "p.id", "c.provider_id")
    .select(["c.id", "c.tenant_id", "c.credentials_encrypted", "p.name as provider"])
    .where("c.mode", "=", "SELF_MANAGED")
    .where("c.is_active", "=", true)
    .execute();

  const affected = rows.filter((r) => !hasWebhookSecret(r.credentials_encrypted));
  console.log(`Active self-managed connections: ${rows.length}`);
  console.log(`Missing webhook_secret: ${affected.length}`);
  for (const r of affected) console.log(`  tenant=${r.tenant_id} provider=${r.provider} connection=${r.id}`);
  await db.destroy();
  process.exit(affected.length ? 1 : 0);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(2);
});
