export function createFeatureGuard(onFailure: (error: unknown) => void) {
  let failed = false;
  return {
    get failed() { return failed; },
    fail(error: unknown) {
      if (failed) return;
      failed = true;
      try { onFailure(error); } catch (callbackError) { console.error(callbackError); }
    },
    run<T>(operation: () => T, fallback: () => T): T {
      if (failed) return fallback();
      try { return operation(); } catch (error) { this.fail(error); return fallback(); }
    },
  };
}
