import assert from "node:assert/strict";
import test from "node:test";
import { needsSortRefresh, sortRefreshInterval } from "../src/sortRefresh.ts";

test("recent checks are reused across tab changes and refreshed when stale", () => {
  const now = 1_000_000;
  assert.equal(needsSortRefresh(undefined, now), true);
  assert.equal(needsSortRefresh(now, now + sortRefreshInterval - 1), false);
  assert.equal(needsSortRefresh(now, now + sortRefreshInterval), true);
});
