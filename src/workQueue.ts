export function createWorkQueue<K>(delay: number) {
  const items: { key: K; run: () => Promise<void>; cancel: () => void }[] = [];
  let running = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const next = () => {
    if (running || timer !== undefined || !items.length) return;
    timer = setTimeout(() => {
      timer = undefined;
      const item = items.shift();
      if (!item) return;
      running = true;
      void item.run().finally(() => { running = false; next(); });
    }, delay);
  };
  return {
    add(key: K, run: () => Promise<void>, cancel: () => void) { items.push({ key, run, cancel }); next(); },
    retain(keys: ReadonlySet<K>) {
      for (let index = items.length - 1; index >= 0; index--) {
        if (!keys.has(items[index].key)) items.splice(index, 1)[0].cancel();
      }
      if (!items.length && timer !== undefined) { clearTimeout(timer); timer = undefined; }
      next();
    },
    clear() {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      for (const item of items.splice(0)) item.cancel();
    },
  };
}
