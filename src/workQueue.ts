export function createWorkQueue(delay: number) {
  const items: { run: () => Promise<void>; cancel: () => void }[] = [];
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
    add(run: () => Promise<void>, cancel: () => void) { items.push({ run, cancel }); next(); },
    clear() {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      for (const item of items.splice(0)) item.cancel();
    },
  };
}
