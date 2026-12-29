// Sounds marked "Got it" (users/{uid}/stats/knownSounds), for every lesson.
import { deleteField, doc, FieldPath, onSnapshot, runTransaction, setDoc, updateDoc } from 'firebase/firestore';
import { getFirebaseFirestore } from '@/lib/auth/firebase-client';
import { checkKnownSounds, type KnownSounds } from '@/lib/known-sounds';
import type { SpeakingAttempt } from '@/types';
import { getCurrentUidOrThrow } from './shared';

const soundsDoc = () => doc(getFirebaseFirestore(), `users/${getCurrentUidOrThrow()}/stats/knownSounds`);
const readSounds = (data: Record<string, unknown> | undefined) => (data?.sounds ?? {}) as KnownSounds;

/** Follows the known sounds; a mark made here shows at once, also offline. */
export function watchKnownSounds(onChange: (known: KnownSounds) => void, onError: () => void): () => void {
  return onSnapshot(soundsDoc(), (snap) => onChange(readSounds(snap.data())), onError);
}

export async function markSoundKnown(key: string): Promise<void> {
  await setDoc(soundsDoc(), { sounds: { [key]: 0 } }, { merge: true });
}

export async function unmarkSoundKnown(key: string): Promise<void> {
  // A path in parts: a key holds spaces and colons.
  await updateDoc(soundsDoc(), new FieldPath('sounds', key), deleteField());
}

/** After a speaking check: counts the known sounds that failed, and brings back the ones that keep failing. */
export async function recordSoundChecks(checks: SpeakingAttempt['checks']): Promise<void> {
  const ref = soundsDoc();
  await runTransaction(getFirebaseFirestore(), async (tx) => {
    const changes = Object.entries(checkKnownSounds(readSounds((await tx.get(ref)).data()), checks));
    if (changes.length === 0) return;
    tx.set(ref, { sounds: Object.fromEntries(changes.map(([key, n]) => [key, n ?? deleteField()])) }, { merge: true });
  });
}
