'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const PREFIX = 'noda.draft.';
const MAX_AGE_MS = 7 * 86_400_000;

function read<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return undefined;
    const row = JSON.parse(raw) as { savedAt: number; data: T };
    if (Date.now() - row.savedAt > MAX_AGE_MS) {
      localStorage.removeItem(PREFIX + key);
      return undefined;
    }
    return row.data;
  } catch {
    return undefined;
  }
}

function write<T>(key: string, data: T | undefined): void {
  try {
    if (data === undefined) localStorage.removeItem(PREFIX + key);
    else localStorage.setItem(PREFIX + key, JSON.stringify({ savedAt: Date.now(), data }));
  } catch {
    // Private mode or full storage: the state just lives in memory.
  }
}

/**
 * useState that survives a reload or leaving the page (localStorage, 7 days).
 * `isEmpty` values remove the key. Read after mount, so server markup stays the same.
 */
export function useStoredState<T>(key: string, initial: T, isEmpty?: (v: T) => boolean): [T, (next: T | ((prev: T) => T)) => void, () => void] {
  const [value, setValue] = useState<T>(initial);
  const [loaded, setLoaded] = useState<string | null>(null);
  const latest = useRef(value);
  const emptyRef = useRef(isEmpty);

  useEffect(() => {
    latest.current = value;
    emptyRef.current = isEmpty;
  });

  // Load once per key, after mount (no server/client mismatch).
  if (loaded !== key && typeof window !== 'undefined') {
    setLoaded(key);
    const saved = read<T>(key);
    setValue(saved === undefined ? initial : saved);
  }

  const loadedRef = useRef(loaded);
  useEffect(() => {
    loadedRef.current = loaded;
  });
  const flush = useCallback(() => {
    // Never write before this key was read, or the saved value would be lost.
    if (loadedRef.current !== key) return;
    const v = latest.current;
    write(key, emptyRef.current?.(v) ? undefined : v);
  }, [key]);

  useEffect(() => {
    if (loaded !== key) return;
    const t = setTimeout(flush, 200);
    return () => clearTimeout(t);
  }, [key, loaded, value, flush]);

  useEffect(() => {
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [flush]);

  const clear = useCallback(() => {
    latest.current = initial;
    setValue(initial);
    write(key, undefined);
    // initial is a constant at call sites
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return [value, setValue, clear];
}
