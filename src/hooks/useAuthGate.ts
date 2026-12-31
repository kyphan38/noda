'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';

import { getFirebaseAuth } from '@/lib/auth/firebase-client';
import { hasAllowlistConfig, isAllowedUser } from '@/lib/auth/allowed-user';
import { isMember } from '@/lib/db/members';
import { clearKept } from '@/lib/kept';
import { noSubscribe, readUidHint, writeUidHint } from '@/lib/auth/uid-hint';

export type AuthState = 'loading' | 'authenticated' | 'unauthorized';

/**
 * Who may use the app: signed in and on the allowlist (when one is set), or a member.
 * E2E mode (dev only) skips sign-in. `isMounted` is false until the first effect.
 *
 * With last session's uid on this device, the page shows at once without
 * waiting for Firebase Auth; only a signed-out answer shows the sign-in screen.
 */
// Last answer in this page load. Every page has its own gate, so without it a tab
// tap first renders nothing and the page appears a moment later, outside the
// navigation (no blank frame, and AppShell's ViewTransition can crossfade). Unset
// on the first load, so hydration still matches the static HTML.
let known: AuthState | null = null;

function remember(state: AuthState, set: (s: AuthState) => void) {
  known = state;
  if (state === 'unauthorized') clearKept();
  set(state);
}

async function mayEnter(user: User): Promise<boolean> {
  if (isAllowedUser(user)) return true;
  try {
    return await isMember(user);
  } catch (err) {
    // Offline: whoever was let in last time on this device stays in.
    return (err as { code?: string }).code === 'unavailable' && readUidHint() === user.uid;
  }
}

export function useAuthGate() {
  const [isMounted, setIsMounted] = useState(() => known !== null);
  const [authState, setAuthState] = useState<AuthState>(() => known ?? 'loading');
  const hint = useSyncExternalStore(noSubscribe, readUidHint, () => '');
  const isE2EMode =
    process.env.NODE_ENV !== 'production' &&
    process.env.NEXT_PUBLIC_E2E_MODE === 'true';

  useEffect(() => {
    setIsMounted(true);

    if (isE2EMode) {
      remember('authenticated', setAuthState);
      return;
    }

    const auth = getFirebaseAuth();
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!hasAllowlistConfig()) {
        writeUidHint(user?.uid ?? null);
        remember(user ? 'authenticated' : 'unauthorized', setAuthState);
        return;
      }
      if (!user) {
        writeUidHint(null);
        remember('unauthorized', setAuthState);
        return;
      }
      const enter = await mayEnter(user);
      // Signed out or switched account during the check: the newer answer counts.
      if (auth.currentUser?.uid !== user.uid) return;
      if (enter) {
        writeUidHint(user.uid);
        remember('authenticated', setAuthState);
        return;
      }
      writeUidHint(null);
      await signOut(auth);
      remember('unauthorized', setAuthState);
    });
    return () => unsub();
  }, [isE2EMode]);

  const logout = useCallback(async () => {
    writeUidHint(null);
    await signOut(getFirebaseAuth());
    remember('unauthorized', setAuthState);
  }, []);

  const shownState: AuthState = authState === 'loading' && hint ? 'authenticated' : authState;
  return { isMounted, authState: shownState, isE2EMode, logout };
}
