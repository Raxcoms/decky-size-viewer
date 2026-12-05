import assert from "node:assert/strict";
import test from "node:test";
import { createSettingsSync } from "../src/settingsSync.ts";

test("an open panel and a reloaded plugin share settings updates", () => {
  const target = new EventTarget();
  const oldPanel = createSettingsSync<{ custom_sort: boolean }>(target);
  const newPlugin = createSettingsSync<{ custom_sort: boolean }>(target);
  const oldSource = Symbol();
  const newSource = Symbol();
  const seen: boolean[] = [];
  const unsubscribe = newPlugin.subscribe((value, source) => { if (source !== newSource) seen.push(value.custom_sort); });
  oldPanel.publish({ custom_sort: false }, oldSource);
  oldPanel.publish({ custom_sort: true }, oldSource);
  newPlugin.publish({ custom_sort: false }, newSource);
  unsubscribe();
  oldPanel.publish({ custom_sort: false }, oldSource);
  assert.deepEqual(seen, [false, true]);
});
