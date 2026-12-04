import assert from "node:assert/strict";
import test from "node:test";
import { createWorkQueue } from "../src/workQueue.ts";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

test("runs storage work one at a time and cancels queued work", async () => {
  const queue = createWorkQueue(0);
  const events: string[] = [];
  let release!: () => void;
  queue.add(async () => { events.push("start"); await new Promise<void>((resolve) => { release = resolve; }); events.push("end"); }, () => events.push("cancel-first"));
  queue.add(async () => { events.push("second"); }, () => events.push("cancel-second"));
  await wait(10);
  queue.clear();
  assert.deepEqual(events, ["start", "cancel-second"]);
  release(); await wait(10);
  assert.deepEqual(events, ["start", "cancel-second", "end"]);
});
