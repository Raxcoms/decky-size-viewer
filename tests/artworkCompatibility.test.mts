import test from "node:test";
import assert from "node:assert/strict";
import { createArtworkCompatibilityCheck } from "../src/artworkCompatibility.ts";

test("reports unrecognized artwork only after a continuous grace period", () => {
  const check = createArtworkCompatibilityCheck(1000);
  assert.equal(check.observe(0, 0, 0), true);
  assert.equal(check.observe(3, 0, 100), true);
  assert.equal(check.observe(3, 0, 1099), true);
  assert.equal(check.observe(3, 0, 1100), false);
  assert.equal(check.observe(3, 1, 1200), true);
  assert.equal(check.observe(3, 0, 1300), true);
  assert.equal(check.observe(0, 0, 5000), true);
});
