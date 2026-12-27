// Dictation misses per lesson (users/{uid}/misses/{lessonId}), for the Mistakes page.
// Misses are queued and written a moment later, so typing fast is not one write per key.
import { collection, deleteField, doc, getDoc, getDocFromCache, getDocs, increment, setDoc, updateDoc } from 'firebase/firestore';
import { getFirebaseFirestore } from '@/lib/auth/firebase-client';
import type { MissDoc, MissRow } from '@/lib/dictation-misses';
import { isDue, nextReview, type ReviewResult } from '@/lib/miss-schedule';
import { getCurrentUidOrThrow } from './shared';

const FLUSH_MS = 2_000;

type Pending = { lessonName: string; items: Map<number, { n: number; text: string; start: number; end: number }> };
const pending = new Map<string, Pending>();
let timer: ReturnType<typeof setTimeout> | null = null;

const missesPath = (uid: string) => `users/${uid}/misses`;

/** Adds `n` misses to a sentence; written within a few seconds. */
export function recordMiss(
  lesson: { id: string; name: string },
  sentence: { id: number; text: string; start: number; end: number },
  n: number,
): void {
  if (n <= 0) return;
  const p = pending.get(lesson.id) ?? { lessonName: lesson.name, items: new Map() };
  p.lessonName = lesson.name;
  const cur = p.items.get(sentence.id);
  p.items.set(sentence.id, { n: (cur?.n ?? 0) + n, text: sentence.text, start: sentence.start, end: sentence.end });
  pending.set(lesson.id, p);
  if (!timer) timer = setTimeout(() => void flushMisses(), FLUSH_MS);
}

export async function flushMisses(): Promise<void> {
  if (timer) clearTimeout(timer);
  timer = null;
  if (pending.size === 0) return;
  const batch = [...pending.entries()];
  pending.clear();
  let uid: string;
  try {
    uid = getCurrentUidOrThrow();
  } catch {
    return; // signed out or E2E mode: nothing to keep
  }
  const now = Date.now();
  await Promise.all(
    batch.map(([lessonId, p]) => {
      const items: Record<string, unknown> = {};
      // A new miss starts the reviews of that line again.
      for (const [id, it] of p.items) {
        items[String(id)] = { n: increment(it.n), text: it.text, start: it.start, end: it.end, at: now, step: 0, due: 0 };
      }
      return setDoc(doc(getFirebaseFirestore(), missesPath(uid), lessonId), { lessonId, lessonName: p.lessonName, items }, { merge: true }).catch(
        (e) => console.warn('[misses] save failed', e),
      );
    }),
  );
}

export async function listMissesFirestore(): Promise<MissDoc[]> {
  const uid = getCurrentUidOrThrow();
  const snap = await getDocs(collection(getFirebaseFirestore(), missesPath(uid)));
  return snap.docs.map((d) => d.data() as MissDoc);
}

/** One lesson's misses, after writing the ones still queued. */
export async function getLessonMisses(lessonId: string): Promise<MissDoc | null> {
  await flushMisses();
  const uid = getCurrentUidOrThrow();
  const snap = await getDoc(doc(getFirebaseFirestore(), missesPath(uid), lessonId));
  return snap.exists() ? (snap.data() as MissDoc) : null;
}

/** A sentence written right in Review: it waits for its next review, or leaves after the last one. */
export async function saveMissReview(row: MissRow, result: ReviewResult): Promise<void> {
  const uid = getCurrentUidOrThrow();
  const next = nextReview(row, result, Date.now());
  const item = `items.${row.sentenceId}`;
  await updateDoc(
    doc(getFirebaseFirestore(), missesPath(uid), row.lessonId),
    next ? { [`${item}.step`]: next.step, [`${item}.due`]: next.due } : { [item]: deleteField() },
  );
}

/** The same for a row kept from an earlier visit. Reads this device's copy, not the server: offline that takes seconds, and the answer is lost if the page closes. */
export async function saveOldMissReview(row: MissRow, result: ReviewResult): Promise<void> {
  const ref = doc(getFirebaseFirestore(), missesPath(getCurrentUidOrThrow()), row.lessonId);
  let current = row;
  try {
    const item = ((await getDocFromCache(ref)).data() as MissDoc | undefined)?.items?.[String(row.sentenceId)];
    if (!item || !isDue(item, Date.now())) return;
    current = { ...row, ...item };
  } catch {
    // Not on this device: the row we have is the best we know.
  }
  await saveMissReview(current, result);
}
