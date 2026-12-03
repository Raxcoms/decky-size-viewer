import assert from "node:assert/strict";
import test from "node:test";
import { formatSize } from "../src/size.ts";

test("sizes over 1000 MiB use binary GiB", () => {
  const mib = 1024 ** 2;
  assert.equal(formatSize(1000 * mib, "en"), "1,000.0 MiB");
  assert.equal(formatSize(1001 * mib, "en"), "1.0 GiB");
  assert.equal(formatSize(1024 * mib, "pt-BR"), "1,0 GiB");
  assert.equal(formatSize(1024 ** 4, "en"), "1.0 TiB");
});
