import assert from "node:assert/strict";
import test from "node:test";
import { appForImage, isLibraryArtwork } from "../src/steamArtwork.ts";

test("artwork adapter finds app in fiber ancestors and rejects unrelated images", () => {
  const image = {
    parentElement: { classList: { contains: (value: string) => value === "asset" } },
    getAttribute: () => null,
    __reactFiber_test: { memoizedProps: {}, return: { memoizedProps: { app: { appid: 42 } }, return: null } },
  } as unknown as Element;
  assert.equal(appForImage(image)?.appid, 42);
  assert.equal(isLibraryArtwork(image, "asset"), true);
  assert.equal(isLibraryArtwork(image, "other"), false);
  assert.equal(appForImage({} as Element), undefined);
});

test("recognizes standard, localized and custom covers by source", () => {
  const matches = (src: string) => isLibraryArtwork({
    parentElement: { classList: { contains: () => false } }, getAttribute: () => src,
  } as unknown as Element);
  for (const src of [
    "/assets/1887840/library_600x900.jpg?c=2306987839",
    "/assets/2407270/18daf6301f88/library_capsule.jpg?c=2124749631",
    "/assets/1627570/library_600x900_brazilian.jpg?c=1929181503",
    "/assets/1627720/library_header.jpg",
    "/assets/1627720/header.jpg?c=1929181759",
    "/customimages/368800p.png?v=1797807384",
    "/customimages/368800.jpg",
  ]) assert.equal(matches(src), true, src);
  for (const src of ["", "/customimages/368800_logo.png", "/customimages/368800_hero.png", "/clientassets/libraryhero/10/library_hero.jpg", "/steaminputglyphs/sd_l1.svg"])
    assert.equal(matches(src), false, src);
});
