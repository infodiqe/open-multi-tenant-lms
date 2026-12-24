/**
 * F-09 guard: every tenant-scoped router mounted in v1.route.ts must sit behind
 * requireActiveTenant, or be on the exempt list below with a reason.
 *
 * A router missing from both fails this test, so a new feature cannot ship a
 * route a suspended tenant can still write to.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/** Mounts that deliberately skip the status check, and why. */
const EXEMPT: Record<string, string> = {
  "/tenant": "audit-log mount and the feature lookup (read-only resolution)",
  "/tenant/auth": "sign-in must always work",
  "/tenant/plans": "suspended tenants buy a plan to recover",
  "/tenant/subscriptions": "suspended tenants reactivate here",
  "/tenant/organization": "onboarding",
  "/tenant/onboarding": "onboarding",
  "/tenant/org-details": "onboarding",
  "/tenant/users": "the signed-in user's own profile",
  "/tenant/domains": "domain management (tracked separately)",
  "/tenant/entitlements": "read-only plan usage",
  "/tenant/payment": "gateway connections; billing recovery",
  "/tenant/invoices": "billing records stay reachable",
  "/routes": "static catalogue of internal routes, read-only, no tenant data",
};

const source = readFileSync(join(__dirname, "../../src/routes/v1.route.ts"), "utf8");
// Every `v1Router.use(` statement, up to the closing `);` at statement level.
const mounts = [...source.matchAll(/v1Router\.use\(\s*"([^"]+)"([\s\S]*?)\);/g)].map((m) => ({
  path: m[1],
  guarded: m[2].includes("requireActiveTenant"),
}));

describe("requireActiveTenant mounts (F-09)", () => {
  it("finds the mounts", () => {
    expect(mounts.length).toBeGreaterThan(50);
  });

  it("guards every tenant-scoped router that is not exempt", () => {
    // A path can be mounted twice (the activity log first, then the router),
    // so a path counts as guarded when any of its mounts carries the check.
    const guarded = new Set(mounts.filter((m) => m.guarded).map((m) => m.path));
    const unguarded = [...new Set(mounts.map((m) => m.path))].filter(
      (p) => !guarded.has(p) && !(p in EXEMPT),
    );
    expect(unguarded).toEqual([]);
  });

  it("guards the routers F-09 named", () => {
    const guarded = new Set(mounts.filter((m) => m.guarded).map((m) => m.path));
    for (const p of [
      "/pages",
      "/tenants",
      "/upload",
      "/tenant/certificate-templates",
      "/tenant/certificate-designer",
      "/tenant/certificate-assignments",
    ]) {
      expect(guarded.has(p), p).toBe(true);
    }
  });

  it("keeps no stale entry on the exempt list", () => {
    const paths = new Set(mounts.map((m) => m.path));
    expect(Object.keys(EXEMPT).filter((p) => !paths.has(p))).toEqual([]);
  });
});
