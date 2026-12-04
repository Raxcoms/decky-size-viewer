import assert from "node:assert/strict";
import test from "node:test";
import { isInstalledLocally } from "../src/steam.ts";

test("only local installation data marks a title installed", () => {
  assert.equal(isInstalledLocally({ appid: 1, local_per_client_data: { installed: true } }), true);
  assert.equal(isInstalledLocally({ appid: 1, local_per_client_data: { installed: false } }), false);
  assert.equal(isInstalledLocally({ appid: 1, local_per_client_data: {} }), false);
  assert.equal(isInstalledLocally({ appid: 1 }), false);
});

test("install status uses Steam release and blocked states", async () => {
  const { installStatus } = await import("../src/steam.ts");
  assert.equal(installStatus({ appid: 1, display_status: 9 }), "installable");
  assert.equal(installStatus({ appid: 1, BIsUnreleased: () => true }), "unavailable");
  assert.equal(installStatus({ appid: 1, BIsAppBlocked: () => true }), "unavailable");
  assert.equal(installStatus({ appid: 1 }), "unknown");
});
