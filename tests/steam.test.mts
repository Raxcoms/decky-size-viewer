import assert from "node:assert/strict";
import test from "node:test";
import { isInstalledLocally } from "../src/steam.ts";

test("only local installation data marks a title installed", () => {
  assert.equal(isInstalledLocally({ appid: 1, local_per_client_data: { installed: true } }), true);
  assert.equal(isInstalledLocally({ appid: 1, local_per_client_data: { installed: false } }), false);
  assert.equal(isInstalledLocally({ appid: 1, local_per_client_data: {} }), false);
  assert.equal(isInstalledLocally({ appid: 1 }), false);
});
