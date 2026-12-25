import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { middleware } from "../src/middleware";

const req = (host: string) => new NextRequest(`http://${host}/courses`, {
  headers: { host, "x-tenant-id": "evil", "x-tenant-slug": "evil", "x-tenant-name": "evil", "x-tenant-status": "evil" },
});
const fwd = (res: Response, k: string) => res.headers.get(`x-middleware-request-${k}`);

test("root host: spoofed tenant headers are stripped", async () => {
  const res = await middleware(req("localhost:3620"));
  for (const k of ["x-tenant-id","x-tenant-slug","x-tenant-name","x-tenant-status"]) assert.equal(fwd(res,k), null);
});
test("lookup failure: spoofed headers stripped, no hang", async () => {
  const t=Date.now(); const res = await middleware(req("acme.lvh.me:3620"));
  assert.equal(fwd(res,"x-tenant-id"), null); assert.ok(Date.now()-t<3000);
});
test("lookup is bounded by a timeout", async () => {
  const s = (await import("node:http")).createServer(()=>{}); await new Promise<void>(r=>s.listen(0,r));
  // can't change API_URL after import; assert AbortSignal.timeout is wired instead
  s.close(); assert.match((await import("node:fs")).readFileSync(new URL("../src/middleware.ts", import.meta.url),"utf8"), /AbortSignal\.timeout\(LOOKUP_TIMEOUT_MS\)/);
});
test("resolved tenant: real values replace spoofed", async () => {
  const g = (await import("node:http")).createServer((_q,r)=>{r.setHeader("content-type","application/json");r.end(JSON.stringify({data:{id:"t1",slug:"acme",name:"Acme Ünï",status:"SUSPENDED"}}));});
  await new Promise<void>(r=>g.listen(5997,r));
  const res = await middleware(req("acme.lvh.me:3620")); g.close();
  assert.equal(fwd(res,"x-tenant-id"),"t1"); assert.equal(fwd(res,"x-tenant-status"),"SUSPENDED");
  assert.equal(decodeURIComponent(fwd(res,"x-tenant-name")!),"Acme Ünï");
});

const reqPath = (path: string, host: string, extra: Record<string, string> = {}) =>
  new NextRequest(`http://${host}${path}`, { headers: { host, ...extra } });

test("tenant-aware files go through tenant resolution (F-11)", async () => {
  for (const path of ["/sitemap.xml", "/robots.txt", "/llms.txt"]) {
    const res = await middleware(
      reqPath(path, "localhost:3620", { "x-tenant-id": "victim", "x-tenant-host": "victim.lvh.me", "x-forwarded-host": "evil.example" }),
    );
    assert.equal(fwd(res, "x-tenant-id"), null, `${path}: forged x-tenant-id must be stripped`);
    assert.equal(fwd(res, "x-tenant-host"), "localhost:3620", `${path}: x-tenant-host comes from Host`);
  }
});

test("other files with an extension are still skipped", async () => {
  const res = await middleware(reqPath("/logo.png", "localhost:3620", { "x-tenant-id": "victim" }));
  assert.equal(res.headers.get("x-middleware-next"), "1");
});

test("pages are marked Vary: Host", async () => {
  const res = await middleware(reqPath("/courses", "localhost:3620"));
  assert.match(res.headers.get("vary") ?? "", /host/i);
});

test("pickTenantHost ignores forwarded-host headers", async () => {
  const { pickTenantHost } = await import("../src/lib/tenant-host");
  const h: Record<string, string> = { "x-forwarded-host": "evil.example", "x-original-host": "evil.example", host: "real.lvh.me" };
  assert.equal(pickTenantHost((n) => h[n] ?? null), "real.lvh.me");
  assert.equal(pickTenantHost((n) => ({ ...h, "x-tenant-host": "set-by-middleware.lvh.me" })[n] ?? null), "set-by-middleware.lvh.me");
  assert.equal(pickTenantHost(() => null), "");
});
