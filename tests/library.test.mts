import assert from "node:assert/strict";
import test from "node:test";
import { isLibraryGridRoute, isLibrarySearchRoute } from "../src/library.ts";

test("only library tab and individual collection routes show overlays", () => {
  for (const path of ["/routes/library", "/library", "/routes/library/", "/routes/library/tab/AllGames", "/routes/library/collection/favorites", "/library/tab/Installed", "/library/collection/hidden"]) {
    assert.equal(isLibraryGridRoute(path), true, path);
  }
  for (const path of ["/routes/library/home", "/routes/library/collections", "/routes/library/app/42", "/routes/store", "/library/tabbed"]) {
    assert.equal(isLibraryGridRoute(path), false, path);
  }
});


test("search overlays only use the all and library search tabs", () => {
  for (const path of ["/routes/search", "/routes/search/tab/All", "/routes/search/tab/Library", "/search/tab/Library"]) {
    assert.equal(isLibrarySearchRoute(path), true, path);
  }
  for (const path of ["/routes/search/tab/Store", "/routes/search/tab/Friends", "/routes/library/home"]) {
    assert.equal(isLibrarySearchRoute(path), false, path);
  }
});
