export interface Measurement<T> { value: T | null; time: number }

export function hydrateMeasurement<K, T>(cache: Map<K, Measurement<T>>, key: K, value: T): void {
  if (!cache.has(key)) cache.set(key, { value, time: 0 });
}

export function recordMeasurementFailure<K, T>(cache: Map<K, Measurement<T>>, key: K, time: number): void {
  cache.set(key, { value: cache.get(key)?.value ?? null, time });
}
