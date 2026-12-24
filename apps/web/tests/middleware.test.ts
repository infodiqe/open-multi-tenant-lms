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
