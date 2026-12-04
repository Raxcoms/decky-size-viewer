export function createCacheWriter<T>(save: (batch: Record<string, T>) => Promise<void>, report: (error: unknown) => void) {
  let values: Record<string, T> = {};
  let writing = false;
  let active = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const schedule = (delay: number) => {
    if (timer === undefined) timer = setTimeout(() => { timer = undefined; flush(); }, delay);
  };
  const flush = () => {
    if (timer !== undefined) { clearTimeout(timer); timer = undefined; }
    if (writing || !Object.keys(values).length) return;
    const batch = values;
    values = {};
    writing = true;
    void save(batch).then(() => {
      writing = false;
      if (Object.keys(values).length) flush();
    }, (error) => {
      writing = false;
      values = { ...batch, ...values };
      report(error);
      if (active) schedule(5000);
    });
  };
  return {
    start() { active = true; if (Object.keys(values).length) flush(); },
    stop() { active = false; flush(); },
    put(key: string, value: T) { values[key] = value; if (!writing) schedule(500); },
    flush,
  };
}
