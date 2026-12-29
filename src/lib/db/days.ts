// What was practiced per day (users/{uid}/days/{YYYY-MM-DD}), for the Today page.
import { collection, doc, documentId, getDocs, increment, query, setDoc, where } from 'firebase/firestore';
import { getFirebaseFirestore } from '@/lib/auth/firebase-client';
import { lineCounts, practiceDay, type DayDoc, type Days, type Skill } from '@/lib/days';
import { getCurrentUidOrThrow } from './shared';

const daysPath = (uid: string) => `users/${uid}/days`;
const marked = new Set<string>();

/**
 * Counts one practice for today. `key` names what was practiced (a lesson, a talk):
 * the same one counts once a day per page load. Never throws, so practice goes on.
 */
export function markPracticed(skill: Skill, key: string): void {
  const day = practiceDay(Date.now());
  const id = `${day}:${skill}:${key}`;
  if (marked.has(id)) return;
  try {
    const uid = getCurrentUidOrThrow();
    marked.add(id);
    setDoc(doc(getFirebaseFirestore(), daysPath(uid), day), { [skill]: increment(1) }, { merge: true }).catch((e) => {
      marked.delete(id);
      console.warn('[days] save failed', e);
    });
  } catch {
    // Signed out or E2E mode: nothing to keep.
  }
}

/** Counts a new dictation line finished today, for the share right at the first try. Never throws. */
export function countDictationLine(gaps: boolean, clean: boolean): void {
  try {
    const ref = doc(getFirebaseFirestore(), daysPath(getCurrentUidOrThrow()), practiceDay(Date.now()));
    const add = Object.fromEntries(lineCounts(gaps, clean).map((k) => [k, increment(1)]));
    setDoc(ref, add, { merge: true }).catch((e) => console.warn('[days] line count failed', e));
  } catch {
    // Signed out or E2E mode: nothing to keep.
  }
}

export async function listDays(since: number): Promise<Days> {
  const uid = getCurrentUidOrThrow();
  const snap = await getDocs(query(collection(getFirebaseFirestore(), daysPath(uid)), where(documentId(), '>=', practiceDay(since))));
  return new Map(snap.docs.map((d) => [d.id, d.data() as DayDoc]));
}
