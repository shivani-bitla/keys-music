import { useEffect, useState } from 'react';

function alwaysValid<T>(value: unknown): value is T {
  return value !== undefined;
}

/** useState backed by localStorage; ignores storage errors (private mode). */
export function usePersistentState<T>(key: string, initial: T, isValid: (v: unknown) => v is T = alwaysValid<T>) {
  const [value, setValue] = useState<T>(() => readStored(key, initial, isValid));
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage unavailable */
    }
  }, [key, value]);
  return [value, setValue] as const;
}

export function readStored<T>(key: string, fallback: T, isValid: (v: unknown) => v is T = alwaysValid<T>): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return isValid(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}
