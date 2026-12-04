import assert from "node:assert/strict";
import test from "node:test";
import { appForImage, isLibraryArtwork } from "../src/steamArtwork.ts";

test("artwork adapter finds app in fiber ancestors and rejects unrelated images", () => {
  const image = {
    parentElement: { classList: { contains: (value: string) => value === "asset" } },
    matches: () => false,
    __reactFiber_test: { memoizedProps: {}, return: { memoizedProps: { app: { appid: 42 } }, return: null } },
  } as unknown as Element;
  assert.equal(appForImage(image)?.appid, 42);
  assert.equal(isLibraryArtwork(image, "asset"), true);
  assert.equal(isLibraryArtwork(image, "other"), false);
  assert.equal(appForImage({} as Element), undefined);
});
