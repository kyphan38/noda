// Kept words (users/{uid}/vocab). The app saves the word and its progress; `set` comes from
// the wordSet function and the rules refuse it from the app.
import { collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, setDoc, updateDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';

import { WORD_SET_FUNCTION_NAME, WORD_USE_FUNCTION_NAME } from '@/constants';
import { getFirebaseFirestore, getFirebaseFunctions } from '@/lib/auth/firebase-client';
import { findInternalData } from '@/lib/talk/internal-data';
import { wordsUsed, type NewWord, type RealUse } from '@/lib/vocab/collect';
import { wordId } from '@/lib/vocab/forms';
import { afterPass, isLearning, MAX_LEARNING, needsSet, newWord, type Patch } from '@/lib/vocab/schedule';
import type { VocabWord, WordSet, WordUse } from '@/lib/vocab/types';
import { getCurrentUidOrThrow, stripUndefinedForFirestore } from './shared';

/** Keep above `timeoutSeconds` in functions/src/lib/vocabCall.ts. */
const CLIENT_TIMEOUT_MS = 130_000;
/** Sets made again on one visit when an earlier try failed. */
const RETRY_SETS = 3;
const LOOKED_UP_LIMIT = 60;

const col = () => collection(getFirebaseFirestore(), `users/${getCurrentUidOrThrow()}/vocab`);

export async function listVocab(): Promise<VocabWord[]> {
  return (await getDocs(col())).docs.map((d) => ({ ...(d.data() as VocabWord), id: d.id }));
}

export async function isKept(word: string): Promise<boolean> {
  const id = wordId(word);
  return id !== '' && (await getDoc(doc(col(), id))).exists();
}

const making = new Map<string, Promise<WordSet>>();

/** Makes the practice of a word; a call that is running is shared. */
export function requestWordSet(id: string): Promise<WordSet> {
  const running = making.get(id);
  if (running) return running;
  asked.add(id);
  const p = httpsCallable<{ id: string }, WordSet>(getFirebaseFunctions(), WORD_SET_FUNCTION_NAME, { timeout: CLIENT_TIMEOUT_MS })({ id }).then((r) => r.data);
  making.set(id, p);
  void p.catch(() => {}).finally(() => making.delete(id));
  return p;
}

/** Asked for on this visit: a set that keeps failing must not cost a call each time Today opens. */
const asked = new Set<string>();

/** Practice that failed earlier, or whose questions are used up, is made, a few at a time, without waiting for it. */
export function makeMissingSets(words: readonly VocabWord[]): void {
  for (const w of words.filter((x) => needsSet(x) && !asked.has(x.id)).slice(0, RETRY_SETS)) requestWordSet(w.id).catch((e) => console.warn('[vocab] set failed', e));
}

export type KeepResult = 'kept' | 'already' | 'full' | 'refused';

/** Keeps a word: it comes back tomorrow. Its practice is made in the background. */
export async function keepWord(w: NewWord): Promise<KeepResult> {
  const id = wordId(w.word);
  if (!id || findInternalData(`${w.word}\n${w.sentence}`).length > 0) return 'refused';
  const words = await listVocab();
  if (words.some((x) => x.id === id)) return 'already';
  if (words.filter(isLearning).length >= MAX_LEARNING) return 'full';
  await setDoc(doc(col(), id), stripUndefinedForFirestore(newWord({ ...w, id }, Date.now())));
  requestWordSet(id).catch((e) => console.warn('[vocab] set failed', e));
  return 'kept';
}

export async function saveWord(id: string, patch: Patch): Promise<void> {
  await updateDoc(doc(col(), id), stripUndefinedForFirestore(patch));
}

export async function dropWord(id: string): Promise<void> {
  await deleteDoc(doc(col(), id));
}

/** Keeps several, one after another so the limit counts right. Never fails: a nice extra, not the work. */
export async function keepWords(list: readonly NewWord[]): Promise<void> {
  try {
    for (const w of list) await keepWord(w);
  } catch (e) {
    console.warn('[vocab] keep failed', e);
  }
}

/** Words you used by yourself in a text or a talk go one step up. Never fails, like keepWords. */
export async function creditWords(uses: readonly RealUse[]): Promise<void> {
  if (uses.length === 0) return;
  const now = Date.now();
  try {
    await Promise.all(wordsUsed(await listVocab(), uses, now).map(({ word, own }) => saveWord(word.id, afterPass(word, now, own))));
  } catch (e) {
    console.warn('[vocab] credit failed', e);
  }
}

export async function requestWordUse(id: string, situation: number, sentence: string): Promise<WordUse> {
  const call = httpsCallable<object, WordUse>(getFirebaseFunctions(), WORD_USE_FUNCTION_NAME, { timeout: CLIENT_TIMEOUT_MS });
  return (await call({ id, situation, sentence })).data;
}

export type SeenWord = { word: string; sentence: string; meaning?: string };

/** Words looked up in lessons, newest first. */
export async function listLookedUp(): Promise<SeenWord[]> {
  const words = collection(getFirebaseFirestore(), `users/${getCurrentUidOrThrow()}/words`);
  return (await getDocs(query(words, orderBy('createdAt', 'desc'), limit(LOOKED_UP_LIMIT)))).docs.map((d) => d.data() as SeenWord).filter((w) => w.word && w.sentence);
}
