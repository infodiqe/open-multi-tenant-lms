/**
 * Tenants must not set platform commission on their gateway connections
 * (P0-03, finding F-14). Drives the real createConnection() and
 * updateConnection() with commission fields in the request body; only the
 * database and repositories are stubbed.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const created: Record<string, unknown>[] = [];
const updated: Record<string, unknown>[] = [];

const existingRow = {
  id: "CONN_1",
  tenant_id: "TENANT_1",
  provider_id: "PROV_RZP",
  mode: "PLATFORM_MANAGED",
  label: "Main",
  credentials_encrypted: null,
  platform_commission_pct: "5",
  platform_commission_flat: null,
  is_active: true,
  is_verified: false,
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
      created.push(row);
      return { ...existingRow, ...row };
    },
    update: async (_id: string, _tenantId: string, patch: Record<string, unknown>) => {
      updated.push(patch);
      return { ...existingRow, ...patch };
    },
  },
}));

import gatewayConnectionService from "../../src/services/gateway-connection.service";

describe("gateway connection commission is operator-only", () => {
  beforeEach(() => {
    created.length = 0;
    updated.length = 0;
  });

  it("ignores commission fields when a tenant creates a connection", async () => {
    await gatewayConnectionService.createConnection("TENANT_1", {
      provider_id: "PROV_RZP",
      mode: "PLATFORM_MANAGED",
      label: "Main",
      // A tenant trying to zero out or set the platform's cut.
      platform_commission_pct: 0,
      platform_commission_flat: 0,
    } as never);

    expect(created).toHaveLength(1);
    expect(created[0].platform_commission_pct).toBeNull();
    expect(created[0].platform_commission_flat).toBeNull();
  });

  it("ignores commission fields when a tenant updates a connection", async () => {
    await gatewayConnectionService.updateConnection("CONN_1", "TENANT_1", {
      label: "Renamed",
      platform_commission_pct: 0,
      platform_commission_flat: 0,
    } as never);

    expect(updated).toHaveLength(1);
    expect(updated[0].label).toBe("Renamed");
    expect(updated[0]).not.toHaveProperty("platform_commission_pct");
    expect(updated[0]).not.toHaveProperty("platform_commission_flat");
  });
});
