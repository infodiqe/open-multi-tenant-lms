/**
 * Tenant resolution (F-04): the request's own Host wins over X-Tenant-Host, a claimed host must
 * be a valid host name, and the lookup cache is bounded however many hosts a client invents.
 */
import http from "node:http";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createTenant, type Tenant } from "../../../admin-api/tests/integration/support/fixtures";
import { startStack, type Stack } from "../../../admin-api/tests/integration/support/stack";

// Read by learner-api's config when startStack imports it.
process.env.TENANT_CACHE_MAX_ENTRIES = "100";

let stack: Stack;
let a: Tenant;
let b: Tenant;

beforeAll(async () => {
  stack = await startStack();
  a = await createTenant(stack.db, "alpha");
  b = await createTenant(stack.db, "bravo");
});
afterAll(() => stack?.stop());

/** GET /tenant/info with exact Host and X-Tenant-Host headers (fetch cannot set Host). */
function tenantInfo(headers: Record<string, string>): Promise<{ status: number; id?: string }> {
  const url = new URL(stack.learner);
  return new Promise((resolve, reject) => {
    const req = http.request({ host: url.hostname, port: url.port, path: "/api/v1/tenant/info", headers }, (res) => {
      let text = "";
      res.on("data", (d) => (text += d));
      res.on("end", () => {
        let id: string | undefined;
        try {
          id = JSON.parse(text).data?.id;
        } catch {
          // not JSON
        }
        resolve({ status: res.statusCode ?? 0, id });
      });
    });
    req.on("error", reject);
    req.end();
  });
}

describe("tenant resolution", () => {
  it("resolves from X-Tenant-Host when the Host is the API's own", async () => {
    const res = await tenantInfo({ Host: "api.internal.test", "X-Tenant-Host": b.host });
    expect(res).toEqual({ status: 200, id: b.id });
  });

  it("lets the Host win over a forged X-Tenant-Host", async () => {
    const res = await tenantInfo({ Host: a.host, "X-Tenant-Host": b.host });
    expect(res).toEqual({ status: 200, id: a.id });
  });

  it("ignores a claimed host that is not a host name", async () => {
    for (const bad of [`${b.host}/../x`, `${b.host} evil`, "a".repeat(300) + ".lvh.me", "b,c.lvh.me"]) {
      const res = await tenantInfo({ Host: "api.internal.test", "X-Tenant-Host": bad });
      expect(res.status, bad).toBe(400);
    }
  });

  it("keeps the lookup cache bounded under a flood of invented hosts", async () => {
    const { tenantCacheSize } = await import("../../src/middlewares/tenant-resolver.middleware");
    const hosts = Array.from({ length: 600 }, (_, i) => `flood-${i}.lvh.me`);
    for (let i = 0; i < hosts.length; i += 25) {
      await Promise.all(hosts.slice(i, i + 25).map((h) => tenantInfo({ Host: "api.internal.test", "X-Tenant-Host": h })));
    }
    expect(tenantCacheSize()).toBeLessThanOrEqual(100);
  });
});
