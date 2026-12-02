'use client';

import { useEffect } from 'react';

import { PREFILL_EVENT, pendingStore, stashPrefill } from '@/lib/talk/prefill';

/** Runs before the sign-in gate: keeps a navi link's prefill and clears the fragment. */
export function TalkPrefillCatcher() {
  useEffect(() => {
    const catchHash = (tell: boolean) => {
      const store = pendingStore();
      if (!store || !window.location.hash || !stashPrefill(store, window.location.hash)) return;
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      // A link pasted into an open Talk tab only changes the fragment: Talk picks it up.
      if (tell) window.dispatchEvent(new Event(PREFILL_EVENT));
    };
    catchHash(false);
    const onHash = () => catchHash(true);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  return null;
}
