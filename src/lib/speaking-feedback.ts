// noda - Picks what to work on after a speaking check, and where to hear it. Pure.

import { nothingSaid } from '@/lib/speaking-score';
import { normalizeDictationTarget } from '@/lib/utils';
import type { SpeakingAttempt } from '@/types';

export type FixLine = {
  text: string;
  /** What the word sounded like, for a mispronounced word. */
  heard: string;
  why: string;
  /** Sentence of the part it is in, from 0; null when it is in several or none. */
  sentence: number | null;
};

const MAX_LINES = 3;
/** Wrong words come first, but one line stays for how the text sounds. */
const MAX_WORD_LINES = 2;

const splitWords = (text: string) => text.split(/\s+/).filter(Boolean);
const wordsOf = (text: string) => normalizeDictationTarget(text).split(' ').filter(Boolean);

/** Which sentence holds word `index` of the part. */
export function sentenceOfWord(index: number, sentences: string[]): number | null {
  let end = 0;
  for (let s = 0; s < sentences.length; s++) {
    end += splitWords(sentences[s]).length;
    if (index < end) return s;
  }
  return null;
}

/** The one sentence with these words, or null when there are several or none. */
function sentenceOfText(text: string, sentences: string[]): number | null {
  const wanted = wordsOf(text).join(' ');
  if (!wanted) return null;
  const found = sentences.flatMap((s, i) => (` ${wordsOf(s).join(' ')} `.includes(` ${wanted} `) ? [i] : []));
  return found.length === 1 ? found[0] : null;
}

/** The top things to practise, wrong words first. Missing words are only marked in the text. */
export function fixNext(attempt: SpeakingAttempt, sentences: string[]): FixLine[] {
  if (nothingSaid(attempt)) return [];
  const words = splitWords(attempt.referenceText);
  const wrong: FixLine[] = attempt.wordIssues
    .filter((i) => i.kind === 'mispronounced')
    .map((i) => ({ text: words[i.index] ?? '', heard: i.heard, why: i.tip, sentence: sentenceOfWord(i.index, sentences) }));

  // The word itself comes first; how it links to the next one only matters after that.
  const issueWords = new Set(attempt.wordIssues.flatMap((i) => wordsOf(words[i.index] ?? '')));
  const line = (text: string, why: string, sentence = sentenceOfText(text, sentences)): FixLine => ({ text, heard: '', why, sentence });
  const missed = (result: 'no' | 'partly') =>
    attempt.checks.filter((c) => c.result === result && c.why).map((c) => line(c.text, c.why ?? '', c.sentence));
  const delivery = (weak: boolean) =>
    (attempt.delivery ?? []).filter((d) => attempt.criteria[d.aspect] <= 3 === weak).map((d) => line(d.text, d.why));

  const picked = [...delivery(true), ...missed('no'), ...delivery(false), ...missed('partly')];
  // Attempts saved before checks had `why`: the model's own list covers those sounds.
  const noWhy = attempt.checks.some((c) => c.result !== 'yes' && c.why === undefined);
  const fixes = attempt.fixes.map((f) => line(f.text, f.why));
  const seen = new Set<string>();
  // The other list only fills what is left.
  const rest = (noWhy ? [...fixes, ...picked] : [...picked, ...fixes]).filter((l) => {
    const w = wordsOf(l.text);
    const key = w.join(' ');
    if (!l.why || (key && seen.has(key)) || (w.length > 0 && w.every((x) => issueWords.has(x)))) return false;
    seen.add(key);
    return true;
  });

  const top = wrong.slice(0, rest.length > 0 ? MAX_WORD_LINES : MAX_LINES);
  return [...top, ...rest.slice(0, MAX_LINES - top.length)];
}
