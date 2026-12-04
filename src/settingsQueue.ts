export function createSettingsQueue<T>() {
  let pending: Promise<unknown> = Promise.resolve();
  return (operation: () => Promise<T>, apply: (value: T) => void): Promise<void> => {
    const next = pending.catch(() => undefined).then(operation).then(apply);
    pending = next;
    return next;
  };
}
