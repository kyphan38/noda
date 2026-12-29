// noda - What to show when a lesson's dictation or shadowing is done. Pure.
import type { DictationRun } from '@/lib/dictation-run';
import { isKnown, type KnownSounds } from '@/lib/known-sounds';
import { normalizeDictationTarget } from '@/lib/utils';
import type { Sentence, ShadowingNote } from '@/types';

export const MAX_HARD_WORDS = 8;
export const MAX_MAIN_SOUNDS = 5;

export type HardWord = {
  /** As written in the lesson, split around the letter that went wrong. */
  before: string;
  letter: string;
  after: string;
  /** Only a hint was used, so there is no wrong letter to mark. */
  hint: boolean;
  /** The first line it went wrong in, and that line's number. */
  sentenceId: number;
  line: number;
};

export type DictationResult = { lines: number; clean: number; words: HardWord[] };

const isLetter = (c: string) => normalizeDictationTarget(c) !== '';

/** The word as the lesson writes it ("don't"), not as it is compared ("dont"). */
function written(sentence: Sentence, word: string): string {
  const token = sentence.text.split(/\s+/).find((t) => normalizeDictationTarget(t) === word);
  return token?.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') || word;
}

/** `word` split at its first letter that differs from what was typed. */
function markLetter(word: string, typed: string, shown: string): Pick<HardWord, 'before' | 'letter' | 'after'> {
  const chars = [...shown];
  const want = [...word];
  const got = [...typed];
  const differs = got.findIndex((c, i) => c !== want[i]);
  // Right but cut short ("sup"): the first missing letter is the one to mark.
  const wrong = differs < 0 && got.length > 0 ? got.length : differs;
  let seen = -1;
  const at = wrong < 0 ? -1 : chars.findIndex((c) => isLetter(c) && ++seen === wrong);
  if (at < 0) return { before: shown, letter: '', after: '' };
  return { before: chars.slice(0, at).join(''), letter: chars[at], after: chars.slice(at + 1).join('') };
}

/**
 * First-try result of the finished lines. Lines done before results were kept are left out.
 * A word that went wrong in several lines shows once, and comes first when not all fit.
 */
export function dictationResult(run: DictationRun, transcript: readonly Sentence[]): DictationResult {
  let lines = 0;
  let clean = 0;
  const found = new Map<string, HardWord & { times: number }>();
  transcript.forEach((sentence, i) => {
    const l = run.lines[sentence.id];
    if (!l?.done || l.old) return;
    lines++;
    if (l.n === 0) clean++;
    // In the order they are said: a saved map comes back in any order.
    const said = [...new Set(normalizeDictationTarget(sentence.text).split(' '))];
    for (const word of said.filter((w) => Object.prototype.hasOwnProperty.call(l.words, w))) {
      const before = found.get(word);
      if (before) {
        before.times++;
        continue;
      }
      const typed = l.words[word];
      found.set(word, { ...markLetter(word, typed, written(sentence, word)), hint: !typed, sentenceId: sentence.id, line: i + 1, times: 1 });
    }
  });
  const words = [...found.values()]
    .sort((a, b) => b.times - a.times)
    .slice(0, MAX_HARD_WORDS)
    .sort((a, b) => a.line - b.line)
    .map(({ before, letter, after, hint, sentenceId, line }) => ({ before, letter, after, hint, sentenceId, line }));
  return { lines, clean, words };
}

export type MainSound = { text: string; sounds: string; sentenceId: number; line: number };

/**
 * The sounds to remember from a lesson's saved Sounds notes: those heard in most lines first,
 * then the first note of each line, so they do not all come from line one. Known sounds are left out.
 */
export function mainSounds(
  analyzed: readonly { sentenceId: number; sourceText: string; notes: readonly ShadowingNote[] }[],
  transcript: readonly Sentence[],
  known: KnownSounds = {}
): MainSound[] {
  const found = new Map<string, MainSound & { times: number; rank: number }>();
  transcript.forEach((sentence, i) => {
    // Notes made for another text (the transcript was edited) no longer fit the line.
    const doc = analyzed.find((d) => d.sentenceId === sentence.id && d.sourceText === sentence.text);
    const seen = new Set<string>();
    doc?.notes.filter((n) => n.type !== 'rhythm' && n.text && n.sounds && !isKnown(known, n)).forEach((n, rank) => {
      const key = `${n.text} ${n.sounds}`.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      const before = found.get(key);
      if (before) before.times++;
      else found.set(key, { text: n.text, sounds: n.sounds, sentenceId: sentence.id, line: i + 1, times: 1, rank });
    });
  });
  return [...found.values()]
    .sort((a, b) => b.times - a.times || a.rank - b.rank || a.line - b.line)
    .slice(0, MAX_MAIN_SOUNDS)
    .sort((a, b) => a.line - b.line)
    .map(({ text, sounds, sentenceId, line }) => ({ text, sounds, sentenceId, line }));
}
