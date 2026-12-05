import assert from "node:assert/strict";
import test from "node:test";
import { nativeSortValue, restoredCustomSort } from "../src/sortSelection.ts";

test("a native selection made while custom sorts are disabled takes precedence", () => {
  assert.equal(restoredCustomSort("required", "8", "1"), undefined);
  assert.equal(restoredCustomSort("required", "8", "8"), "required");
  assert.equal(restoredCustomSort("required", null, "8"), "required");
});

test("native sort comparison ignores unrelated settings and malformed data", () => {
  assert.equal(nativeSortValue('{"eSortBy":8,"other":true}'), "8");
  assert.equal(nativeSortValue('{"eSortBy":1}'), "1");
  assert.equal(nativeSortValue('broken'), null);
});
