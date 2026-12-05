import assert from "node:assert/strict";
import test from "node:test";
import { nextStaleIndex } from "../src/sortScheduler.ts";

test("skips fresh entries without scheduling each one", () => {
  const items = Array.from({ length: 2500 }, (_, i) => i);
  assert.equal(nextStaleIndex(items, 0, (i) => i === 2499), 2499);
  assert.equal(nextStaleIndex(items, 0, () => false), 2500);
});
