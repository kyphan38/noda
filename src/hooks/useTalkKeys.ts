'use client';

import { useEffect, useRef } from 'react';

type Keys = {
  phase: 'answer' | 'checking' | 'review' | 'end';
  /** Recording or checking: Esc cancels it. */
  busy: boolean;
  cancel: () => void;
  toggle: () => void;
  next: () => void;
  retry: () => void;
  pickVersion: (index: number) => void;
};

/** Computer keys for a talk: Space records, Esc cancels; in review Enter next, R try again, 1-3 versions. */
export function useTalkKeys(keys: Keys) {
  const ref = useRef(keys);
  useEffect(() => {
    ref.current = keys;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = ref.current;
      if (e.code === 'Escape' && k.busy) {
        k.cancel();
        return;
      }
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      if (e.code === 'Space') {
        // Space never scrolls the talk: not when held (repeats), not in review,
        // not when a button has focus (that would also click it a second time).
        e.preventDefault();
        if (!e.repeat && k.phase !== 'review') k.toggle();
        return;
      }
      if (e.repeat) return;
      if (k.phase === 'review') {
        const pressed = e.key;
        if (e.code === 'Enter' && el?.tagName !== 'BUTTON') {
          e.preventDefault();
          k.next();
        } else if (pressed === 'r' || pressed === 'R') k.retry();
        else if (['1', '2', '3'].includes(pressed)) k.pickVersion(Number(pressed) - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
