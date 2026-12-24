import assert from "node:assert/strict";
import test from "node:test";

import { TtlLruCache } from "../src/utils/ttl-lru-cache";

test("never holds more than maxEntries, and evicts the least recently used", () => {
  const c = new TtlLruCache<string, number>(3);
  c.set("a", 1, 1000, 0);
  c.set("b", 2, 1000, 0);
  c.set("c", 3, 1000, 0);
  assert.equal(c.get("a", 1), 1); // a becomes most recent
  c.set("d", 4, 1000, 1); // evicts b
  assert.equal(c.size, 3);
  assert.equal(c.get("b", 2), undefined);
  assert.equal(c.get("a", 2), 1);
  assert.equal(c.get("c", 2), 3);
  assert.equal(c.get("d", 2), 4);
});

test("size stays flat under a flood of distinct keys", () => {
  const c = new TtlLruCache<string, null>(500);
  for (let i = 0; i < 100_000; i++) c.set(`host-${i}.example`, null, 15_000, i);
  assert.equal(c.size, 500);
});

test("entries expire after their own TTL, and a cached null is a hit", () => {
  const c = new TtlLruCache<string, string | null>(10);
  c.set("found", "t", 60_000, 0);
  c.set("missing", null, 15_000, 0);
  assert.equal(c.get("missing", 14_999), null);
  assert.equal(c.get("missing", 15_000), undefined);
  assert.equal(c.get("found", 59_999), "t");
  assert.equal(c.get("found", 60_000), undefined);
});

test("deleteWhere removes matching values only", () => {
  const c = new TtlLruCache<string, { id: string } | null>(10);
  c.set("x", { id: "T1" }, 1000, 0);
  c.set("y", { id: "T2" }, 1000, 0);
  c.set("z", null, 1000, 0);
  c.deleteWhere((v) => v?.id === "T1");
  assert.equal(c.get("x", 1), undefined);
  assert.deepEqual(c.get("y", 1), { id: "T2" });
  assert.equal(c.get("z", 1), null);
});

test("rejects a non-positive size", () => {
  assert.throws(() => new TtlLruCache(0));
});
