import assert from "node:assert/strict";
import test from "node:test";
import { createSettingsQueue } from "../src/settingsQueue.ts";

test("settings operations are applied in request order and recover after errors", async () => {
  const queue = createSettingsQueue<number>();
  const applied: number[] = [];
  let release!: () => void;
  const first = queue(async () => { await new Promise<void>((resolve) => { release = resolve; }); return 1; }, (v) => applied.push(v));
  const second = queue(async () => 2, (v) => applied.push(v));
  await Promise.resolve(); await Promise.resolve();
  release();
  await Promise.all([first, second]);
  assert.deepEqual(applied, [1, 2]);
  await assert.rejects(queue(async () => { throw Error("failed"); }, () => {}));
  await queue(async () => 3, (v) => applied.push(v));
  assert.deepEqual(applied, [1, 2, 3]);
});
