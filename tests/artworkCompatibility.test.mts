import test from "node:test";
import assert from "node:assert/strict";
import { createArtworkCompatibilityCheck, isVisibleArtworkCandidate } from "../src/artworkCompatibility.ts";

test("reports unrecognized artwork only after a continuous grace period", () => {
  const check = createArtworkCompatibilityCheck(1000);
  assert.equal(check.observe(0, 0, 0), true);
  assert.equal(check.observe(3, 0, 100), true);
  assert.equal(check.observe(3, 0, 1099), true);
  assert.equal(check.observe(3, 0, 1100), false);
  assert.equal(check.observe(3, 1, 1200), true);
  assert.equal(check.observe(3, 0, 1300), true);
  assert.equal(check.observe(0, 0, 5000), true);
});

test("ignores artwork outside the scroll viewport", () => {
  const viewport = { top: 0, left: 0, right: 800, bottom: 600 };
  const image = (top: number) => ({
    getBoundingClientRect: () => ({ top, bottom: top + 150, left: 0, right: 100, width: 100, height: 150 }),
    closest: () => ({ getBoundingClientRect: () => viewport }),
  }) as unknown as Element;
  assert.equal(isVisibleArtworkCandidate(image(500)), true);
  assert.equal(isVisibleArtworkCandidate(image(700)), false);
  assert.equal(isVisibleArtworkCandidate(image(-200)), false);
});
