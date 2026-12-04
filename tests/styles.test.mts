import assert from "node:assert/strict";
import test from "node:test";
import { colorParts, colorRoles, colorsFor, isSidePlacement, styleDefaults } from "../src/styles.ts";

test("styles keep their own colors and expose relevant controls", () => {
  const saved = { glass: { text: "hsla(120, 50%, 50%, 1)" } };
  assert.equal(colorsFor("glass", saved).text, "hsla(120, 50%, 50%, 1)");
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
