import { useLayoutEffect } from 'react';

/** A view that replaces another inside one page starts at its top, not where the old one was scrolled to. */
export function useTopOnOpen() {
  useLayoutEffect(() => {
    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'instant' });
  }, []);
}
