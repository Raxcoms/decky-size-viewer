import assert from "node:assert/strict";
import test from "node:test";
import { createMeasurementVersions, hydrateMeasurement, recordMeasurementFailure } from "../src/measurementCache.ts";

test("later requests supersede earlier measurements only for the same key", () => {
  const versions = createMeasurementVersions();
  const old = versions.begin("download:42:linux");
  const other = versions.begin("download:42:windows");
  const latest = versions.begin("download:42:linux");
  assert.equal(old(), false);
  assert.equal(latest(), true);
  assert.equal(other(), true);
});

test("a newer required-space update invalidates an in-flight snapshot", () => {
  const versions = createMeasurementVersions();
  const before = versions.snapshot("required:42:");
  assert.equal(before(), true);
  versions.begin("required:42:");
  assert.equal(before(), false);
  assert.equal(versions.snapshot("required:42:")(), true);
});

test("late hydration cannot overwrite an authoritative unavailable result", () => {
  const cache = new Map([[42, { value: null as number | null, time: 10 }]]);
  hydrateMeasurement(cache, 42, 123);
  assert.deepEqual(cache.get(42), { value: null, time: 10 });
  hydrateMeasurement(cache, 43, 456);
  assert.deepEqual(cache.get(43), { value: 456, time: 0 });
});

test("request failure retains the previous value while delaying retry", () => {
  const cache = new Map([[42, { value: 123 as number | null, time: 0 }]]);
  recordMeasurementFailure(cache, 42, 100);
  assert.deepEqual(cache.get(42), { value: 123, time: 100 });
});
