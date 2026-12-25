// noda - The question of one review: never the same one twice in a row. Pure.
import { blankOut, type Blank } from './forms';
import type { ReadyWord, WordItem } from './types';

/** A small stable number from a text. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Remember: the sentence it came from; after a miss, one of its partners, then another sentence. */
export function rememberCue(w: ReadyWord): Blank {
  const { forms, partners, items, base } = w.set;
  const cues = [w.sentence, ...partners].flatMap((t) => blankOut(t, forms) ?? []);
  for (const i of items) {
    const [before, after] = i.text.split('____');
    if (i.fits) cues.push({ before, answer: base, after: after ?? '' });
  }
  return cues[w.asked % cues.length];
}

/** Decide: three sentences, one or two of them right. How many changes, so it cannot be guessed. */
export function decideItems(w: ReadyWord): WordItem[] {
  const right = w.set.items.filter((i) => i.fits);
  const wrong = w.set.items.filter((i) => !i.fits);
  const two = hash(`${w.id}:${w.asked}`) % 2 === 0;
  const take = (list: WordItem[], n: number) => Array.from({ length: Math.min(n, list.length) }, (_, i) => list[(w.asked * 2 + i) % list.length]);
  return [...take(right, two ? 2 : 1), ...take(wrong, two ? 1 : 2)].sort((a, b) => hash(a.text + w.asked) - hash(b.text + w.asked));
}

/** Use takes the first two situations, Bring back the others. */
export function situationFor(w: ReadyWord): number {
  const last = w.set.situations.length - 1;
  return Math.min((w.step === 3 ? 2 : 0) + (w.asked % 2), last);
}
