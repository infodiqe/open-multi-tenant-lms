/**
 * Self-managed gateway connections must carry a webhook secret (P0-05, F-07).
 * Drives the real createConnection() and updateConnection(); only the database
 * and repositories are stubbed. The check runs before any call to the gateway.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const writes: Record<string, unknown>[] = [];

const existingRow = {
  id: "CONN_1",
  tenant_id: "TENANT_1",
  provider_id: "PROV_RZP",
  mode: "SELF_MANAGED",
  label: "Main",
  credentials_encrypted: { cipher: "x" },
  platform_commission_pct: null,
  platform_commission_flat: null,
  is_active: true,
  is_verified: true,
  connected_at: new Date(),
  status: "ACTIVE",
  created_at: new Date(),
  updated_at: new Date(),
};

vi.mock("../../src/db/connection", () => ({
  db: { transaction: () => ({ execute: (fn: (t: unknown) => unknown) => fn({}) }) },
}));

vi.mock("../../src/repositories/billing-providers.repository", () => ({
  findProviderById: async () => ({
    id: "PROV_RZP",
    name: "RAZORPAY",
    display_name: "Razorpay",
    credential_schema: null,
    is_visible_to_tenant: true,
  }),
  findVisibleProviders: async () => [],
}));

vi.mock("../../src/repositories/tenant-gateway-connections.repository", () => ({
  default: {
    findById: async () => existingRow,
    findAllByTenantId: async () => [existingRow],
    deactivateAllForTenant: async () => undefined,
    activateExclusive: async () => undefined,
    create: async (row: Record<string, unknown>) => {
      writes.push(row);
      return { ...existingRow, ...row };
    },
    update: async (_id: string, _tenantId: string, patch: Record<string, unknown>) => {
      writes.push(patch);
      return { ...existingRow, ...patch };
    },
  },
}));

const fetchSpy = vi.fn();
vi.stubGlobal("fetch", fetchSpy);

import gatewayConnectionService from "../../src/services/gateway-connection.service";

describe("self-managed connections require a webhook secret", () => {
  beforeEach(() => {
    writes.length = 0;
    fetchSpy.mockReset();
  });

  it("rejects creating a Razorpay connection without webhook_secret", async () => {
    await expect(
      gatewayConnectionService.createConnection("TENANT_1", {
        provider_id: "PROV_RZP",
        mode: "SELF_MANAGED",
        credentials: { key_id: "rzp_test_x", key_secret: "s" },
      })
    ).rejects.toThrow(/webhook secret is required/i);
    expect(writes).toHaveLength(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("rejects a blank webhook_secret", async () => {
    await expect(
      gatewayConnectionService.createConnection("TENANT_1", {
        provider_id: "PROV_RZP",
        mode: "SELF_MANAGED",
        credentials: { key_id: "rzp_test_x", key_secret: "s", webhook_secret: "   " },
      })
    ).rejects.toThrow(/webhook secret is required/i);
  });

  it("rejects replacing credentials without webhook_secret", async () => {
    await expect(
      gatewayConnectionService.updateConnection("CONN_1", "TENANT_1", {
        credentials: { key_id: "rzp_test_y", key_secret: "s2" },
      })
    ).rejects.toThrow(/webhook secret is required/i);
    expect(writes).toHaveLength(0);
  });

  it("still allows a label-only update", async () => {
    await gatewayConnectionService.updateConnection("CONN_1", "TENANT_1", { label: "Renamed" });
    expect(writes).toHaveLength(1);
  });
});

describe("hasWebhookSecret", () => {
  it("is false for empty or unreadable credentials and never throws", async () => {
    const { hasWebhookSecret } = await import("../../src/utils/credential-encryption");
    expect(hasWebhookSecret(null)).toBe(false);
    expect(hasWebhookSecret({})).toBe(false);
    expect(hasWebhookSecret({ cipher: "garbage" })).toBe(false);
    expect(hasWebhookSecret("not-sealed")).toBe(false);
  });
});
