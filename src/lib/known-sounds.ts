// noda - Sounds the learner marked "Got it": which notes they cover, and when they come back. Pure.
import { isWeakWord } from '@/lib/cloze';
import { normalizeDictationTarget } from '@/lib/utils';
import type { SpeakingAttempt } from '@/types';

/** Failed speaking checks in a row that bring a known sound back. */
export const MISSES_TO_RETURN = 2;

/** Sound key -> speaking checks failed in a row since it was marked. */
export type KnownSounds = Readonly<Record<string, number>>;

/** A Sounds note or a speaking-check item: both carry the same words and sounds. */
type Sound = { type: string; text: string; sounds: string; via?: string };

/**
 * How the weak form of a small word is spelled in `sounds`. Only plain weak forms: "to" in
 * "want to" can also be said "nuh" (wanna), which is a harder sound and must not match.
 */
const WEAK_FORMS: Readonly<Record<string, readonly string[]>> = {
  a: ['uh'],
  an: ['uhn'],
  the: ['thuh'],
  to: ['tuh'],
  of: ['uhv', 'uv'],
  for: ['fer', 'fur'],
  from: ['fruhm', 'frum'],
  at: ['uht'],
  as: ['uhz'],
  and: ['uhn', 'uhnd', 'un', 'n'],
  than: ['thuhn', 'thun'],
  that: ['thuht'],
  can: ['kuhn', 'kun', 'kin'],
  was: ['wuhz', 'wuz'],
  were: ['wer', 'wur'],
  you: ['yuh'],
  your: ['yer', 'yur'],
  them: ['thuhm'],
  us: ['uhs'],
  some: ['suhm'],
};

/** The small word a note is about ("to" in "to work"), when that is all that changes in it. */
function weakWord({ type, text, sounds, via }: Sound): string | null {
  if (type !== 'reduction' || via) return null;
  const words = normalizeDictationTarget(text).split(' ');
  const small = words.filter(isWeakWord);
  if (small.length !== 1) return null;
  const word = small[0];
  if (!Object.prototype.hasOwnProperty.call(WEAK_FORMS, word)) return null;
  const forms = WEAK_FORMS[word];
  const syllables = sounds.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  // At an edge of the words, the weak form is at the same edge of the sounds.
  const said =
    words[0] === word ? syllables.slice(0, 1) : words[words.length - 1] === word ? syllables.slice(-1) : syllables.slice(1, -1);
  return said.some((s) => forms.includes(s)) ? word : null;
}

/**
 * What "Got it" on this note covers: the weak form of one small word wherever it is said, or else
 * only the same words said the same way. Null when there is no sound to know (rhythm notes).
 */
export function soundKey(sound: Sound): string | null {
  if (sound.type === 'rhythm' || !sound.text || !sound.sounds) return null;
  const word = weakWord(sound);
  if (word) return `weak:${word}`;
  const text = normalizeDictationTarget(sound.text);
  const sounds = sound.sounds.toLowerCase().replace(/[^a-z]/g, '');
  return text && sounds ? `${sound.type}:${text}:${sounds}` : null;
}

export const isKnown = (known: KnownSounds, sound: Sound): boolean => {
  const key = soundKey(sound);
  return key !== null && key in known;
};

/**
 * The known sounds one speaking check changes: the new number of misses in a row, or null when
 * the sound comes back. One recording counts once per sound, and one "no" in it is a miss;
 * "partly" changes nothing.
 */
export function checkKnownSounds(known: KnownSounds, checks: SpeakingAttempt['checks']): Record<string, number | null> {
  const missed = new Map<string, boolean>();
  for (const check of checks) {
    const key = soundKey(check);
    if (key === null || !(key in known) || check.result === 'partly') continue;
    missed.set(key, check.result === 'no' || missed.get(key) === true);
  }
  const changes: Record<string, number | null> = {};
  for (const [key, miss] of missed) {
    const n = miss ? known[key] + 1 : 0;
    if (n !== known[key]) changes[key] = n >= MISSES_TO_RETURN ? null : n;
  }
  return changes;
}
