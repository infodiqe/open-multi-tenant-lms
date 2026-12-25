// Sign-in regressions: the admin /login <-> /dashboard loop (QA, 24 Dec 2026)
// and the callbackUrl open redirect (F-34).
import { test, expect, type Page } from "@playwright/test";
import { ADMIN, CONSOLE, DEMO, WEB } from "../helpers";

async function fill(page: Page, a: { email: string; password: string }) {
  await page.getByLabel(/email/i).first().fill(a.email);
  await page.getByLabel(/password/i).first().fill(a.password);
  await page.getByRole("button", { name: /sign in|log in|login|continue/i }).last().click();
}

test("admin: stale cookie without localStorage shows login, no loop", async ({ page, context }) => {
  await context.addCookies([{ name: "admin_auth_token", value: "stale", domain: "localhost", path: "/" }]);
  const navs: string[] = [];
  page.on("framenavigated", (f) => f === page.mainFrame() && navs.push(new URL(f.url()).pathname));
  await page.goto(`${ADMIN}/login`);
  await expect(page.getByLabel(/password/i).first()).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(2000);
  expect(new URL(page.url()).pathname).toBe("/login");
  expect(navs.length).toBeLessThan(5);
  expect((await context.cookies()).find((c) => c.name === "admin_auth_token")).toBeUndefined();
});

test("admin: real sign-in lands on the dashboard", async ({ page }) => {
  await page.goto(`${ADMIN}/dashboard/courses`);
  await expect(page).toHaveURL(/\/login\?callbackUrl=%2Fdashboard%2Fcourses/);
  await fill(page, DEMO.tenantOwner());
  await page.waitForURL(/\/dashboard\/courses/, { timeout: 30_000 });
});

test("admin: callbackUrl to another site is ignored", async ({ page }) => {
  await page.goto(`${ADMIN}/login?callbackUrl=${encodeURIComponent("https://example.org")}`);
  await fill(page, DEMO.tenantOwner());
  await page.waitForURL((u) => u.pathname !== "/login", { timeout: 30_000 });
  expect(new URL(page.url()).origin).toBe(ADMIN);
});

test("console and storefront sign-in", async ({ page }) => {
  await page.goto(`${CONSOLE}/login`);
  await fill(page, DEMO.operator());
  await page.waitForURL((u) => !u.pathname.endsWith("/login"), { timeout: 30_000 });
  await page.goto(`${WEB}/login`);
  await fill(page, DEMO.learner());
  await page.waitForURL((u) => !u.pathname.endsWith("/login"), { timeout: 30_000 });
});
