import assert from "node:assert/strict";
import test from "node:test";
import { shouldProbeLibraryArtwork } from "../src/artworkRoute.ts";

test("collection covers do not trigger the game artwork compatibility check", () => {
  assert.equal(shouldProbeLibraryArtwork("/routes/library/tab/Collections", true), false);
  assert.equal(shouldProbeLibraryArtwork("/routes/library/collection/uc-123", true), true);
  assert.equal(shouldProbeLibraryArtwork("/routes/library/tab/Installed", true), true);
  assert.equal(shouldProbeLibraryArtwork("/routes/search", false), false);
});
