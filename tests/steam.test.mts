import assert from "node:assert/strict";
import test from "node:test";
import { isInstalledLocally } from "../src/steam.ts";

test("only local installation data marks a title installed", () => {
  assert.equal(isInstalledLocally({ appid: 1, local_per_client_data: { installed: true } }), true);
  assert.equal(isInstalledLocally({ appid: 1, local_per_client_data: { installed: false } }), false);
  assert.equal(isInstalledLocally({ appid: 1, local_per_client_data: {} }), false);
  assert.equal(isInstalledLocally({ appid: 1 }), false);
});

test("install status checks whether a single mounted library has enough space", async () => {
  const { installStatus } = await import("../src/steam.ts");
  const app = { appid: 1, display_status: 9 };
  assert.equal(installStatus(app, 100, [{ nFreeSpace: 99 }, { nFreeSpace: 99 }]), "unavailable");
  assert.equal(installStatus(app, 100, [{ nFreeSpace: 99 }, { nFreeSpace: 101 }]), "installable");
  assert.equal(installStatus(app, 100, [{ nFreeSpace: 100 }]), "unavailable");
  assert.equal(installStatus({ ...app, display_status: 1 }, 100, [{ nFreeSpace: 101 }]), "installable");
  assert.equal(installStatus(app, 100, [{ nFreeSpace: 500, bIsMounted: false }, { nFreeSpace: 50 }]), "unavailable");
  assert.equal(installStatus(app, 100, [{ nFreeSpace: 50 }, {}]), "unknown");
  assert.equal(installStatus(app, undefined, [{ nFreeSpace: 500 }]), "unknown");
  assert.equal(installStatus(app, 100, []), "unknown");
  assert.equal(installStatus({ ...app, BIsUnreleased: () => true }, 100, [{ nFreeSpace: 500 }]), "unavailable");
});
