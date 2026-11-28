// localStorage wrapped in try/catch: the app works even if storage is blocked.
import { useEffect, useRef, useState } from 'react';
import type { StateStorage } from 'zustand/middleware';

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable: keep working in memory */
  }
}

export function removeKey(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export const safeStorage: StateStorage = {
  getItem: (name) => {
    try { return window.localStorage.getItem(name); } catch { return null; }
  },
  setItem: (name, value) => {
    try { window.localStorage.setItem(name, value); } catch { /* ignore */ }
  },
  removeItem: (name) => {
    try { window.localStorage.removeItem(name); } catch { /* ignore */ }
  },
};

/** useState that saves the tool's inputs in localStorage. */
export function usePersisted<T>(key: string, initial: T): [T, (v: T | ((p: T) => T)) => void, () => void] {
  const fullKey = `fpro:inputs:${key}`;
  const [state, setState] = useState<T>(() => {
    const saved = readJson<T | null>(fullKey, null);
    if (saved === null) return initial;
    if (initial && typeof initial === 'object' && !Array.isArray(initial) && saved && typeof saved === 'object' && !Array.isArray(saved)) {
      return { ...initial, ...saved };
    }
    return saved;
  });
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    writeJson(fullKey, state);
  }, [fullKey, state]);
  const reset = () => { removeKey(fullKey); setState(initial); };
  return [state, setState, reset];
}
