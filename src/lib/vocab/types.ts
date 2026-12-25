// noda - Kept words (users/{uid}/vocab/{id}): understood and used, not learned by heart.
// The set types mirror functions/src/lib/wordSet.ts and wordUse.ts.

export type WordItem = { text: string; fits: boolean; why: string };
export type WordSet = {
  /** The word to practice, in its dictionary form. */
  base: string;
  meaning: string;
  forms: string[];
  partners: string[];
  near: { word: string; line: string };
  items: WordItem[];
  situations: string[];
  /** Reviews done when these questions were made. */
  from?: number;
};
export type UseVerdict = 'good' | 'meaning' | 'partner' | 'form';
export type WordUse = { verdict: UseVerdict; hint: string; why: string; example: string; slip: { wrong: string; right: string } | null };

/** 0 Remember, 1 Decide, 2 Use, 3 Bring back, 4 yours. */
export type WordStep = 0 | 1 | 2 | 3 | 4;
export const YOURS = 4;
export const STEP_LABELS = ['Remember', 'Decide', 'Use', 'Bring back', 'Yours'] as const;

export type OwnSentence = { text: string; where: 'review' | 'write' | 'speak'; at: number };

export type VocabWord = {
  id: string;
  /** As it was met; `set.base` is what is practiced. */
  word: string;
  /** Where it was met. */
  sentence: string;
  meaning?: string;
  source: 'lesson' | 'write' | 'speak';
  lessonId?: string;
  start?: number;
  end?: number;
  step: WordStep;
  due: number;
  /** Misses in a row on this step, and all of them. */
  fails: number;
  misses: number;
  /** Reviews so far, so each one asks something else. */
  asked: number;
  /** Last day it moved: one step a day at most. */
  day?: string;
  /** Your own sentences with it, newest first. */
  mine: OwnSentence[];
  createdAt: number;
  /** Written by wordSet. */
  set?: WordSet;
};

export type ReadyWord = VocabWord & { set: WordSet };
export const isReady = (w: VocabWord): w is ReadyWord => !!w.set;
/** What to show as its name. */
export const nameOf = (w: Pick<VocabWord, 'word' | 'set'>) => w.set?.base ?? w.word;
