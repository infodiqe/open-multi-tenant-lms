import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { sanitizeForLog } from "../src/utils/log-safe";

describe("sanitizeForLog", () => {
  it("strips CR, LF, NUL and Unicode line separators", () => {
    assert.equal(sanitizeForLog("a\r\nb\u0000c\u2028d\u2029e"), "abcde");
  });

  it("returns empty string for nullish values", () => {
    assert.equal(sanitizeForLog(null), "");
    assert.equal(sanitizeForLog(undefined), "");
  });

  it("leaves ordinary host names unchanged", () => {
    assert.equal(sanitizeForLog("northwind.example.com"), "northwind.example.com");
  });
});
