import assert from "node:assert/strict";
import test from "node:test";
import { getLocale, resolveLocale, startLocale, subscribeLocale, t } from "../src/i18n.ts";

test("Steam and browser language names map to supported translations", () => {
  assert.equal(resolveLocale("brazilian"), "pt-BR");
  assert.equal(resolveLocale("pt_BR"), "pt-BR");
  assert.equal(resolveLocale("portuguese"), "pt-PT");
  assert.equal(resolveLocale("pt-PT"), "pt-PT");
  assert.equal(resolveLocale("german"), "en");
});

test("Steam language overrides the browser fallback and updates subscribers", async () => {
  Object.defineProperty(globalThis, "navigator", { value: { language: "en-US" }, configurable: true });
  let refresh: (() => void) | undefined;
  let language = "brazilian";
  Object.defineProperty(globalThis, "window", { value: {
    SteamClient: { Settings: { GetCurrentLanguage: async () => language } },
    setInterval: (callback: () => void) => { refresh = callback; return 1; },
    clearInterval: () => { refresh = undefined; },
  }, configurable: true });
  let changes = 0;
  const unsubscribe = subscribeLocale(() => { changes++; });
  const stop = startLocale();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(getLocale(), "pt-BR");
  assert.equal(t("required", { size: "2,0 GiB" }), "Necessário 2,0 GiB");
  assert.equal(t("sortUpToSize", { size: "10" }), "10 GiB ou menos");
  language = "german";
  refresh?.();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(getLocale(), "en");
  assert.equal(t("required", { size: "2.0 GiB" }), "Required 2.0 GiB");
  assert.equal(t("sortUpToSize", { size: "10" }), "10 GiB or less");
  assert.equal(changes, 2);
  stop();
  unsubscribe();
  assert.equal(refresh, undefined);
});
