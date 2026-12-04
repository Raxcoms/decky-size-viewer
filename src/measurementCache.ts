export interface Measurement<T> { value: T | null; time: number }

export function createMeasurementVersions() {
  const versions = new Map<string, number>();
  return {
    snapshot(key: string) {
      const version = versions.get(key) || 0;
      return () => (versions.get(key) || 0) === version;
    },
    begin(key: string) {
      const version = (versions.get(key) || 0) + 1;
      versions.set(key, version);
      return () => versions.get(key) === version;
    },
  };
}

export function hydrateMeasurement<K, T>(cache: Map<K, Measurement<T>>, key: K, value: T): void {
  if (!cache.has(key)) cache.set(key, { value, time: 0 });
}

export function recordMeasurementFailure<K, T>(cache: Map<K, Measurement<T>>, key: K, time: number): void {
  cache.set(key, { value: cache.get(key)?.value ?? null, time });
}
