import assert from "node:assert/strict";
import test from "node:test";
import { requiredSpaceUpdate } from "../src/requiredSpace.ts";

test("distinguishes unavailable requirements from partial and invalid updates", () => {
  assert.equal(requiredSpaceUpdate(0), null);
  assert.equal(requiredSpaceUpdate("0"), null);
  assert.equal(requiredSpaceUpdate("123"), 123);
  for (const value of [undefined, null, "", -1, "unknown", NaN]) assert.equal(requiredSpaceUpdate(value), undefined);
});
