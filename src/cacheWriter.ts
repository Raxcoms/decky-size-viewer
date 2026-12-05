const pendingWriters = new Set<() => Promise<void>>();

export async function discardCacheWrites(): Promise<void> {
  await Promise.all([...pendingWriters].map((discard) => discard()));
}

export function createCacheWriter<T>(save: (batch: Record<string, T>) => Promise<void>, report: (error: unknown) => void, delay = 500) {
  let values: Record<string, T> = {};
  let writing = false;
  let active = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let current: Promise<void> | undefined;
  const discard = async () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    values = {};
    await current;
    values = {};
    pendingWriters.delete(discard);
  };

  const schedule = (delay: number) => {
    if (timer === undefined) timer = setTimeout(() => { timer = undefined; flush(); }, delay);
  };
  const flush = () => {
    if (timer !== undefined) { clearTimeout(timer); timer = undefined; }
    if (writing || !Object.keys(values).length) return;
    const batch = values;
    values = {};
    writing = true;
    current = save(batch).then(() => {
      writing = false;
      if (Object.keys(values).length) flush();
      else if (!active) pendingWriters.delete(discard);
    }, (error) => {
      writing = false;
      values = { ...batch, ...values };
      report(error);
      if (active) schedule(5000);
    });
  };
  return {
    start() { active = true; pendingWriters.add(discard); if (Object.keys(values).length) flush(); },
    stop() { active = false; flush(); if (!writing && !Object.keys(values).length) pendingWriters.delete(discard); },
    put(key: string, value: T) { values[key] = value; if (!writing) schedule(delay); },
    flush,
  };
}
