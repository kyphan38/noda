// noda - When a kept word comes back, and with which kind of question. Pure.
import { dayKey } from '@/lib/daily-queue';
import { startOfDayAfter } from '@/lib/miss-schedule';
import { isReady, YOURS, type OwnSentence, type ReadyWord, type VocabWord, type WordStep } from './types';

/** Days before each step: Remember, Decide, Use, Bring back. */
const WAIT_DAYS = [1, 3, 7, 21] as const;
/** Words to think about each day. */
export const DAILY_WORDS = 4;
/** More than this is a debt, not a list. */
export const MAX_LEARNING = 30;
/** Misses in a row that send a word one step back. */
const BACK_AFTER = 2;
/** Misses in all before noda asks if the word is worth it, and again after as many. */
const ASK_DROP = 4;
const MAX_MINE = 5;
/** Reviews before a word still being learned gets new questions. Same as in functions/src/lib/wordSet.ts. */
export const FRESH_AFTER = 4;

export type Patch = Partial<VocabWord>;

export const isLearning = (w: VocabWord) => w.step < YOURS;

/** No questions yet, or all of them were asked: a hard word must not be answered from memory. */
export const needsSet = (w: VocabWord) => isLearning(w) && (!w.set || w.asked - (w.set.from ?? 0) >= FRESH_AFTER);

export const newWord = (w: Pick<VocabWord, 'id' | 'word' | 'sentence' | 'source'> & Patch, now: number): VocabWord => ({
  step: 0,
  due: startOfDayAfter(now, WAIT_DAYS[0]),
  fails: 0,
  misses: 0,
  asked: 0,
  mine: [],
  createdAt: now,
  ...w,
});

const withMine = (w: VocabWord, own: OwnSentence | undefined): Patch => (own ? { mine: [own, ...w.mine.filter((m) => m.text !== own.text)].slice(0, MAX_MINE) } : {});

/** Right, or used in a real text: one step up. */
export function afterPass(w: VocabWord, now: number, own?: OwnSentence): Patch {
  const step = Math.min(w.step + 1, YOURS) as WordStep;
  return { step, due: step === YOURS ? 0 : startOfDayAfter(now, WAIT_DAYS[step]), fails: 0, asked: w.asked + 1, day: dayKey(now), ...withMine(w, own) };
}

/** Missed: tomorrow again with another question; after two in a row, one step back. */
export function afterMiss(w: VocabWord, now: number, own?: OwnSentence): Patch {
  const back = w.fails + 1 >= BACK_AFTER;
  return {
    step: (back ? Math.max(0, w.step - 1) : w.step) as WordStep,
    fails: back ? 0 : w.fails + 1,
    misses: w.misses + 1,
    due: startOfDayAfter(now, 1),
    asked: w.asked + 1,
    day: dayKey(now),
    ...withMine(w, own),
  };
}

/** After this miss, ask if the word is worth keeping. */
export const askDrop = (misses: number) => misses > 0 && misses % ASK_DROP === 0;

/** Words for today, longest waiting first. A word whose practice is not made yet waits. */
export const pickDailyWords = (words: readonly VocabWord[], now: number, n = DAILY_WORDS): ReadyWord[] =>
  words.filter(isReady).filter((w) => isLearning(w) && w.due <= now).sort((a, b) => a.due - b.due || a.createdAt - b.createdAt).slice(0, n);
