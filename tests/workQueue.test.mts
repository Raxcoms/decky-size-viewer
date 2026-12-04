import assert from "node:assert/strict";
import test from "node:test";
import { createWorkQueue } from "../src/workQueue.ts";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

test("runs storage work one at a time and cancels queued work", async () => {
  const queue = createWorkQueue<string>(0);
  const events: string[] = [];
  let release!: () => void;
  queue.add("first", async () => { events.push("start"); await new Promise<void>((resolve) => { release = resolve; }); events.push("end"); }, () => events.push("cancel-first"));
  queue.add("second", async () => { events.push("second"); }, () => events.push("cancel-second"));
  await wait(10);
  queue.clear();
  assert.deepEqual(events, ["start", "cancel-second"]);
  release(); await wait(10);
  assert.deepEqual(events, ["start", "cancel-second", "end"]);
});

test("scrolling cancels off-screen queued scans and runs newly visible games next", async () => {
  const queue = createWorkQueue<string>(0);
  const events: string[] = [];
  let release!: () => void;
  queue.add("active", async () => { events.push("active"); await new Promise<void>((resolve) => { release = resolve; }); }, () => events.push("cancel-active"));
  queue.add("old", async () => { events.push("old"); }, () => events.push("cancel-old"));
  await wait(10);
  queue.retain(new Set(["new"]));
  queue.add("new", async () => { events.push("new"); }, () => events.push("cancel-new"));
  release(); await wait(20);
  assert.deepEqual(events, ["active", "cancel-old", "new"]);
});
