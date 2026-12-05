import assert from "node:assert/strict";
import test from "node:test";
import { createCacheWriter, discardCacheWrites } from "../src/cacheWriter.ts";

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

test("cache reset waits for active writes and discards queued values", async () => {
  const batches: Record<string, number>[] = [];
  let release!: () => void;
  const writer = createCacheWriter<number>(async (batch) => {
    batches.push(batch);
    await new Promise<void>((resolve) => { release = resolve; });
  }, () => {});
  writer.start(); writer.put("old", 1); writer.flush(); writer.put("queued", 2); writer.stop();
  const reset = discardCacheWrites();
  release(); await reset;
  assert.deepEqual(batches, [{ old: 1 }]);
});

test("shutdown drains later updates only after the active write finishes", async () => {
  const batches: Record<string, number>[] = [];
  let release!: () => void;
  const writer = createCacheWriter<number>(async (batch) => {
    batches.push(batch);
    if (batches.length === 1) await new Promise<void>((resolve) => { release = resolve; });
  }, () => {});
  writer.start(); writer.put("game", 1); writer.flush();
  writer.put("game", 2); writer.stop();
  assert.deepEqual(batches, [{ game: 1 }]);
  release(); await tick();
  assert.deepEqual(batches, [{ game: 1 }, { game: 2 }]);
});

test("failed writes survive shutdown and retry on restart", async () => {
  const batches: Record<string, number>[] = [];
  const writer = createCacheWriter<number>(async (batch) => {
    batches.push(batch);
    if (batches.length === 1) throw Error("offline");
  }, () => {});
  writer.start(); writer.put("game", 1); writer.flush(); writer.stop();
  await tick(); writer.start(); await tick(); writer.stop();
  assert.deepEqual(batches, [{ game: 1 }, { game: 1 }]);
});
