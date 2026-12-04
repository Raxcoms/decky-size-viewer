import assert from "node:assert/strict";
import test from "node:test";
import { createSortFreshness } from "../src/sortRefresh.ts";

test("recent checks are reused across tab changes and refreshed when stale", () => {
  const freshness = createSortFreshness(1000);
  assert.equal(freshness.needsRefresh("game", 5000), true);
  freshness.mark("game", 5000);
  assert.equal(freshness.needsRefresh("game", 5999), false);
  assert.equal(freshness.needsRefresh("game", 6000), true);
  assert.equal(freshness.nextDelay(["game"], 5500), 500);
  assert.equal(freshness.nextDelay([], 5500), undefined);
  assert.equal(freshness.nextDelay(["new", "game"], 5500), 0);
});
