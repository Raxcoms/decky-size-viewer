import assert from "node:assert/strict";
import test from "node:test";
import { colorTracks } from "../src/colorTracks.ts";

test("slider tracks follow hue, saturation and lightness in order", () => {
  const a = colorTracks(10, 20, 30);
  const hue = colorTracks(40, 20, 30);
  const saturation = colorTracks(10, 60, 30);
  const lightness = colorTracks(10, 20, 70);
  assert.equal(a.hue, hue.hue);
  assert.notEqual(a.saturation, hue.saturation);
  assert.equal(a.saturation, saturation.saturation);
  assert.equal(a.lightness, lightness.lightness);
  assert.notEqual(a.lightness, saturation.lightness);
  assert.notEqual(a.alpha, lightness.alpha);
  assert.match(a.alpha, /repeating-conic-gradient/);
});
