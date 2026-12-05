import test from "node:test";
import assert from "node:assert/strict";
import { createSectionLabels, customSectionProps, groupGames, preferLive, type SortableGame } from "../src/librarySort.ts";

const gib = 1024 ** 3;
const games: SortableGame[] = [
  { appid: 1, name: "Alpha", installed: false, download: 22 * gib, required: 110 * gib },
  { appid: 2, name: "Beta", installed: false, download: 55 * gib },
  { appid: 3, name: "Gamma", installed: true, library: "/disk/b", installedBytes: 4 * gib },
  { appid: 4, name: "Delta", installed: true, library: "/disk/a", installedBytes: 2 * gib },
  { appid: 5, name: "Epsilon", installed: true, library: "/disk/b", installedBytes: 12 * gib },
  { appid: 6, name: "Zeta", installed: true },
  { appid: 7, name: "Eta", installed: false },
];

test("groups download and required space independently, placing unknown values last", () => {
  assert.deepEqual(groupGames(games, "download").map((s) => [s.key, s.games.map((g) => g.appid)]), [
    ["size:60", [2]], ["size:30", [1]], ["unknown", [7]], ["installed", [4, 5, 3, 6]],
  ]);
  assert.deepEqual(groupGames(games, "required").slice(0, 2).map((s) => [s.key, s.games.map((g) => g.appid)]), [
    ["size:110", [1]], ["unknown", [2, 7]],
  ]);
});

test("download sort falls back to required space only when download is unknown", () => {
  const input: SortableGame[] = [
    { appid: 1, name: "Fallback", installed: false, required: 15 * gib },
    { appid: 2, name: "Known", installed: false, download: 12 * gib, required: 30 * gib },
    { appid: 3, name: "Unknown", installed: false },
  ];
  const sections = groupGames(input, "download");
  assert.deepEqual(sections.map((section) => [section.key, section.games.map((game) => game.appid)]), [
    ["size:20", [1, 2]], ["unknown", [3]],
  ]);
});

test("groups installed titles by library and sorts each by measured size", () => {
  assert.deepEqual(groupGames(games, "disk").map((s) => [s.key, s.games.map((g) => g.appid)]), [
    ["disk:/disk/a", [4]], ["disk:/disk/b", [5, 3]], ["unknown", [6]], ["uninstalled", [1, 2, 7]],
  ]);
});

test("distinguishes libraries with the same display name", () => {
  const first = { key: "disk:/a", label: "Games" };
  const labelsFor = createSectionLabels();
  const second = { key: "disk:/b", label: "Games" };
  const labels = labelsFor([
    first,
    second,
    { key: "disk:/c", label: "Games (/a)" },
  ]);
  assert.equal(new Set(labels).size, 3);
  assert.equal(labels[0], "Games");
  assert.equal(labels[1], "Games (2)");
  assert.equal(labelsFor([second])[0], labels[1]);
  assert.equal(labelsFor([first, second])[0], labels[0]);
});

test("replaces a temporary disk heading when Steam loads its label", () => {
  const labels = createSectionLabels();
  assert.deepEqual(labels([{ key: "disk:a", label: "Disk", provisional: true }]), ["Disk"]);
  assert.deepEqual(labels([{ key: "disk:a", label: "Internal storage" }]), ["Internal storage"]);
});

test("live overlay measurements take precedence over the cached sort snapshot", () => {
  const cached = 2 * gib;
  assert.equal(preferLive(6 * gib, cached), 6 * gib);
  assert.equal(preferLive(undefined, cached), cached);
  assert.equal(preferLive(null, cached), null);
  const game: SortableGame = { appid: 8, name: "Game", installed: false, required: preferLive(25 * gib, undefined) ?? undefined };
  assert.equal(groupGames([game], "required")[0].key, "size:30");
});

test("custom sections do not inherit the previous native sort's cover labels", () => {
  for (const nativeSort of [1, 8]) {
    const original = { eSortBy: nativeSort, childSections: ["native"], collection: "games" };
    const custom = customSectionProps(original, ["custom"]);
    assert.equal(custom.eSortBy, 0);
    assert.deepEqual(custom.childSections, ["custom"]);
    assert.equal(custom.collection, "games");
    assert.equal(original.eSortBy, nativeSort);
    assert.deepEqual(original.childSections, ["native"]);
  }
});

test("uses 20 GiB steps above 90 GiB and includes the stated size", () => {
  const values = [0.5, 1, 2, 5, 10, 20, 90, 100, 110, 130, 251];
  const apps: SortableGame[] = values.map((value, index) => ({
    appid: index + 1, name: String(value), installed: false, download: value * gib, required: value * gib,
  }));
  const expected = ["size:270", "size:130", "size:110", "size:90", "size:20", "size:10", "size:5", "size:2", "size:1"];
  for (const mode of ["download", "required"] as const) {
    const sections = groupGames(apps, mode);
    assert.deepEqual(sections.map((section) => section.key), expected);
    assert.deepEqual(sections.find((section) => section.key === "size:110")?.games.map((game) => game.name), ["110", "100"]);
    for (const value of [1, 2, 5, 10, 20, 90, 110, 130]) {
      assert.ok(sections.find((section) => section.key === `size:${value}`)?.games.some((game) => game.name === String(value)));
    }
  }
});

test("sizes just above a boundary enter the next group", () => {
  const boundaries = [1, 2, 5, 10, 20, 90, 110];
  const next = [2, 5, 10, 20, 30, 110, 130];
  for (const mode of ["download", "required"] as const) {
    boundaries.forEach((size, index) => {
      const game: SortableGame = { appid: index + 1, name: "Game", installed: false, [mode]: size * gib + 1 };
      assert.equal(groupGames([game], mode)[0].key, `size:${next[index]}`);
    });
  }
});
