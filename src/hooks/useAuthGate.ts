'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';

import { getFirebaseAuth } from '@/lib/auth/firebase-client';
import { hasAllowlistConfig, isAllowedUser } from '@/lib/auth/allowed-user';
import { noSubscribe, readUidHint, writeUidHint } from '@/lib/auth/uid-hint';

export type AuthState = 'loading' | 'authenticated' | 'unauthorized';

/**
 * Who may use the app: signed in and on the allowlist (when one is set).
 * E2E mode (dev only) skips sign-in. `isMounted` is false until the first effect.
 *
 * With last session's uid on this device, the page shows at once without
 * waiting for Firebase Auth; only a signed-out answer shows the sign-in screen.
 */
export function useAuthGate() {
  const [isMounted, setIsMounted] = useState(false);
  const [authState, setAuthState] = useState<AuthState>('loading');
  const hint = useSyncExternalStore(noSubscribe, readUidHint, () => '');
  const isE2EMode =
    process.env.NODE_ENV !== 'production' &&
    process.env.NEXT_PUBLIC_E2E_MODE === 'true';

  useEffect(() => {
    setIsMounted(true);

    if (isE2EMode) {
      setAuthState('authenticated');
      return;
    }

    const auth = getFirebaseAuth();
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!hasAllowlistConfig()) {
        writeUidHint(user?.uid ?? null);
        setAuthState(user ? 'authenticated' : 'unauthorized');
        return;
      }
      if (!user) {
        writeUidHint(null);
        setAuthState('unauthorized');
        return;
      }
      if (isAllowedUser(user)) {
        writeUidHint(user.uid);
        setAuthState('authenticated');
        return;
      }
      writeUidHint(null);
      await signOut(auth);
      setAuthState('unauthorized');
    });
    return () => unsub();
  }, [isE2EMode]);

  const logout = useCallback(async () => {
    writeUidHint(null);
    await signOut(getFirebaseAuth());
    setAuthState('unauthorized');
  }, []);

  const shownState: AuthState = authState === 'loading' && hint ? 'authenticated' : authState;
  return { isMounted, authState: shownState, isE2EMode, logout };
}
