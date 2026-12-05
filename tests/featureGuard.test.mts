import assert from "node:assert/strict";
import test from "node:test";
import { createFeatureGuard } from "../src/featureGuard.ts";

test("a failed feature falls back and reports only once", () => {
  const errors: unknown[] = [];
  const guard = createFeatureGuard((error) => errors.push(error));
  const error = new Error("Steam changed");
  assert.equal(guard.run(() => { throw error; }, () => "native"), "native");
  assert.equal(guard.run(() => "custom", () => "native"), "native");
  guard.fail(new Error("again"));
  assert.deepEqual(errors, [error]);
  assert.equal(guard.failed, true);
});

test("successful work stays enabled and does not run its fallback", () => {
  const guard = createFeatureGuard(() => assert.fail("unexpected failure"));
  assert.equal(guard.run(() => 42, () => assert.fail("unexpected fallback")), 42);
  assert.equal(guard.failed, false);
});
