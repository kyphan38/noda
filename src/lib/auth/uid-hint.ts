'use client';

// Last signed-in uid on this device (same idea as logi, legi, hodi, navi).
// With it, pages and Firestore reads start from the local cache before
// Firebase Auth has read IndexedDB. If auth then says signed out, the gate
// shows the sign-in screen and the hint is cleared.

import { onAuthStateChanged } from 'firebase/auth';

import { getFirebaseAuth } from '@/lib/auth/firebase-client';

const UID_HINT_KEY = 'noda.uid';

let authKnown = false;

export function readUidHint(): string {
  try {
    return localStorage.getItem(UID_HINT_KEY) ?? '';
  } catch {
    return '';
  }
}

export function writeUidHint(uid: string | null): void {
  try {
    if (uid) localStorage.setItem(UID_HINT_KEY, uid);
    else localStorage.removeItem(UID_HINT_KEY);
  } catch {
    // Private mode: no hint, pages wait for auth as before.
  }
}

/** For useSyncExternalStore: the hint is read once, it does not change while a page is open. */
export const noSubscribe = () => () => {};

/** Called on Firebase Auth's first answer (firebase-client.ts). */
export function markAuthKnown(): void {
  authKnown = true;
}

/** Last session's uid while auth is still loading, '' once auth has answered. */
export function pendingUidHint(): string {
  return authKnown ? '' : readUidHint();
}

/**
 * Calls `onUid` at once with the known or last session's uid (if any), then with every auth
 * answer. The same uid twice in a row is passed only once, so a listener
 * started from the hint is not restarted when auth confirms it.
 */
export function watchUid(onUid: (uid: string | null) => void): () => void {
  let last: string | null | undefined;
  const emit = (uid: string | null) => {
    if (uid === last) return;
    last = uid;
    onUid(uid);
  };
  // Auth first, so Firestore started from the hint already has its auth provider.
  const auth = getFirebaseAuth();
  const start = auth.currentUser?.uid || pendingUidHint();
  if (start) emit(start);
  return onAuthStateChanged(auth, (user) => emit(user?.uid ?? null));
}
