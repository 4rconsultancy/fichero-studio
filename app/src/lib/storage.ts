/** localStorage wrapper that never throws; falls back to memory. */
const mem = new Map<string, string>();

export function getItem(key: string): string | null {
  try {
    const v = localStorage.getItem(key);
    if (v !== null) return v;
  } catch {
    /* ignore */
  }
  return mem.get(key) ?? null;
}

export function setItem(key: string, value: string): void {
  mem.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

export function getJson<T>(key: string, fallback: T): T {
  const raw = getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const setJson = (key: string, value: unknown) => setItem(key, JSON.stringify(value));
