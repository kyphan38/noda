// Write: pieces in users/{uid}/writings. The writeCheck function adds `first` and `check`;
// the rules refuse them from the app.
import { collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, runTransaction, setDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';

import { WRITE_CHECK_FUNCTION_NAME, WRITE_FIX_FUNCTION_NAME } from '@/constants';
import { getFirebaseFirestore, getFirebaseFunctions } from '@/lib/auth/firebase-client';
import { addFixes, type TalkMistake } from '@/lib/talk/mistake-bank';
import { marksToFixes } from '@/lib/write/marks';
import { checkExtras } from '@/lib/write/prompts';
import type { WriteChannel, WriteCheck, WriteMark, Writing } from '@/lib/write/types';
import { getCurrentUidOrThrow, stripUndefinedForFirestore } from './shared';

/** Keep above `timeoutSeconds` in functions/src/writeCheck.ts. */
const CHECK_CLIENT_TIMEOUT_MS = 130_000;
/** A second look at one sentence: after this the answer is shown instead. */
const FIX_CLIENT_TIMEOUT_MS = 25_000;
/** Enough for the lists and the help level; older pieces stay saved. */
const LIST_LIMIT = 200;

const writingRef = (id: string) => doc(getFirebaseFirestore(), `users/${getCurrentUidOrThrow()}/writings`, id);

export async function listWritings(): Promise<Writing[]> {
  const uid = getCurrentUidOrThrow();
  const snap = await getDocs(query(collection(getFirebaseFirestore(), `users/${uid}/writings`), orderBy('updatedAt', 'desc'), limit(LIST_LIMIT)));
  return snap.docs.map((d) => ({ ...(d.data() as Writing), id: d.id }));
}

export async function getWriting(id: string): Promise<Writing | null> {
  const snap = await getDoc(writingRef(id));
  // A piece that is only being checked has no date yet.
  return snap.exists() && snap.data().createdAt ? { ...(snap.data() as Writing), id: snap.id } : null;
}

/** Saves the learner's side of a piece. */
export async function saveWriting(w: Writing): Promise<void> {
  const mine: Partial<Writing> = { ...w };
  delete mine.first;
  delete mine.check;
  for (const k of ['checkedAt', 'checkingUntil', 'claimId']) delete (mine as Record<string, unknown>)[k];
  // mergeFields: `results` is replaced as a whole, and the server's fields stay.
  const data = stripUndefinedForFirestore(mine);
  await setDoc(writingRef(w.id), data, { mergeFields: Object.keys(data) });
}

export async function deleteWriting(id: string): Promise<void> {
  await deleteDoc(writingRef(id));
}

/** Puts the mistakes of a finished piece into the shared bank, once, whatever device finishes it. */
export async function bankWriting(w: Writing): Promise<void> {
  if (!w.first || !w.check) return;
  const fixes = marksToFixes(w.first, w.check, w.results ?? []);
  const db = getFirebaseFirestore();
  const uid = getCurrentUidOrThrow();
  await runTransaction(db, async (tx) => {
    if ((await tx.get(writingRef(w.id))).data()?.banked) return;
    const refs = [...new Set(fixes.map((f) => f.pattern))].map((p) => doc(db, `users/${uid}/talkMistakes`, p));
    const rows = (await Promise.all(refs.map((r) => tx.get(r)))).flatMap((s) => (s.exists() ? [s.data() as TalkMistake] : []));
    for (const m of addFixes(new Map(rows.map((r) => [r.pattern, r])), fixes, w.id, Date.now())) tx.set(doc(db, `users/${uid}/talkMistakes`, m.pattern), m);
    tx.set(writingRef(w.id), { banked: true }, { merge: true });
  });
}

/** `watch`: the mistake to look for first. */
export async function requestWriteCheck(w: Writing, watch: string | null): Promise<{ first: string; check: WriteCheck }> {
  const call = httpsCallable<object, { first: string; check: WriteCheck }>(getFirebaseFunctions(), WRITE_CHECK_FUNCTION_NAME, { timeout: CHECK_CLIENT_TIMEOUT_MS });
  const { id: writingId, kind, channel, promptText, level, text } = w;
  return (await call({ writingId, kind, ...(channel ? { channel } : {}), promptText, level, text, ...checkExtras(w), ...(watch ? { watch } : {}) })).data;
}

/** What is still wrong in a sentence fixed in the learner's own way. Empty: it is correct. */
export async function requestWriteFix(fix: { before: string; answer: string; sentence: string; task: string; channel?: WriteChannel }): Promise<WriteMark[]> {
  const call = httpsCallable<object, { marks: WriteMark[] }>(getFirebaseFunctions(), WRITE_FIX_FUNCTION_NAME, { timeout: FIX_CLIENT_TIMEOUT_MS });
  return (await call(stripUndefinedForFirestore(fix))).data.marks;
}
