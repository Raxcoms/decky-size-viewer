import assert from "node:assert/strict";
import test from "node:test";
import { colorParts, colorRoles, colorsFor, isSidePlacement, styleDefaults, accentDefaults, diskColor, disksFor, folderForLibrary, librarySortPath, libraryDiskLabel } from "../src/styles.ts";

test("styles keep their own colors and expose relevant controls", () => {
  const saved = { glass: { text: "hsla(120, 50%, 50%, 1)" } };
  assert.equal(colorsFor("glass", saved).text, "hsla(120, 50%, 50%, 1)");
  assert.equal(colorsFor("glass", saved, false).text, styleDefaults.glass.text);
  assert.equal(colorsFor("glass", saved, true).text, "hsla(120, 50%, 50%, 1)");
  assert.equal(colorsFor("classic", saved).text, styleDefaults.classic.text);
  assert.deepEqual(colorRoles("text"), ["text"]);
  assert.deepEqual(colorRoles("glass"), ["background", "text", "accent"]);
  assert.deepEqual(colorParts("hsla(120, 50%, 50%, 0.5)"), [120, 50, 50, 0.5]);
});


test("left and right use a vertical layout", () => {
  assert.equal(isSidePlacement("left"), true);
  assert.equal(isSidePlacement("right"), true);
  assert.equal(isSidePlacement("top"), false);
  assert.equal(isSidePlacement("bottom"), false);
});

test("dynamic disk colors distinguish disks and match Steam library aliases", () => {
  const folders = [{ strFolderPath: "/var/home/user/Steam", strDriveName: "/var/home" }, { strFolderPath: "/media/card", strDriveName: "/media/card", strUserLabel: "Card" }];
  assert.equal(folderForLibrary(folders, "/home/user/Steam/")?.strDriveName, "/var/home");
  assert.equal(disksFor(folders).length, 2);
  assert.notEqual(diskColor("/var/home", folders, {}), diskColor("/media/card", folders, {}));
  assert.notEqual(accentDefaults.installable, accentDefaults.unavailable);
  assert.notEqual(accentDefaults.unknown, accentDefaults.unavailable);
  assert.equal(diskColor("/var/home", folders, { "/var/home": "custom" }), "custom");
});

test("sorting keeps libraries with the same drive name separate", () => {
  const folders = [{ strFolderPath: "/var/home/a", strDriveName: "Games" }, { strFolderPath: "/media/b", strDriveName: "Games" }];
  assert.equal(librarySortPath(folders, "/home/a/"), "/home/a");
  assert.equal(librarySortPath(folders, "/media/b"), "/media/b");
  const disks = { "/var/home/a": "/var/home/a", "/media/b": "/var/home/a" };
  assert.equal(librarySortPath(folders, "/media/b", disks), librarySortPath(folders, "/home/a", disks));
});

test("internal Steam library gets a localized disk label", () => {
  assert.equal(libraryDiskLabel({ strFolderPath: "/var/home/armada/.local/share/Steam", strDriveName: "/var/home" }, "Internal storage"), "Internal storage");
  assert.equal(libraryDiskLabel({ strFolderPath: "/media/card", strUserLabel: "Card" }, "Internal storage"), "Card");
  assert.equal(libraryDiskLabel({ strFolderPath: "/media/card", strDriveName: "/media/card" }, "Internal storage"), undefined);
});

test("disk colors are distinct for large library lists", () => {
  const folders = Array.from({ length: 20 }, (_, index) => ({ strDriveName: `/disk/${String(index).padStart(2, "0")}` }));
  const colors = folders.map((folder) => diskColor(folder.strDriveName, folders, {}));
  assert.equal(new Set(colors).size, folders.length);
});

test("disk colors remain stable as other libraries appear or disappear", () => {
  const folder = { strDriveName: "/media/game" };
  const before = diskColor(folder.strDriveName, [folder], {});
  assert.equal(diskColor(folder.strDriveName, [{ strDriveName: "/aaa" }, folder], {}), before);
  assert.equal(diskColor(folder.strDriveName, [], {}), before);
});
