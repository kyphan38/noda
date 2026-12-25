// noda - Where kept words come from, and where they are seen in real use. Pure.
import { dayKey } from '@/lib/daily-queue';
import type { TalkSession } from '@/lib/talk/types';
import { taskOf } from '@/lib/write/prompts';
import type { Writing } from '@/lib/write/types';
import { sentenceWith, usesForm } from './forms';
import { isLearning } from './schedule';
import { isReady, type OwnSentence, type ReadyWord, type VocabWord } from './types';

export type NewWord = Pick<VocabWord, 'word' | 'sentence' | 'source' | 'meaning' | 'lessonId' | 'start' | 'end'>;

/** The [Vietnamese] words of a finished piece: you needed them, so they are worth keeping. */
export const wordsMissedIn = (w: Writing): NewWord[] =>
  (w.check?.gaps ?? []).map((g) => ({ word: g.en, sentence: sentenceWith(w.text, [g.en]) ?? g.example, source: 'write' as const }));

/** A text you made, and what was on the screen while you made it. */
export type RealUse = { text: string; seen: string; where: OwnSentence['where'] };

/** The first draft, before any answer. A word in the task, in an earlier part, or inside a mark does not count; nor does a second writing. */
export const realUseInWriting = (w: Writing): RealUse[] =>
  w.first && w.check && !w.redoOf
    ? [{ text: w.first, seen: [w.promptText, w.prior ?? '', ...(taskOf(w)?.phrases ?? []), ...w.check.marks.map((m) => w.first!.slice(m.at.start, m.at.end))].join('\n'), where: 'write' }]
    : [];

/** Your answers in a talk. A word the partner just said, a hint or a fix does not count. */
export const realUseInTalk = (s: Pick<TalkSession, 'turns'>, phrases: readonly { text: string }[]): RealUse[] =>
  s.turns.map((t) => ({
    text: t.transcript,
    seen: [t.ai.text, ...(t.ideas ?? []), ...phrases.map((p) => p.text), ...t.review.fixes.map((f) => f.wrong)].join('\n'),
    where: 'speak' as const,
  }));

/** Learning words you used alone today, each with your sentence. Not on the day it was kept, and once a day. */
export function wordsUsed(words: readonly VocabWord[], uses: readonly RealUse[], now: number): { word: ReadyWord; own: OwnSentence }[] {
  const today = dayKey(now);
  return words.filter(isReady).flatMap((word) => {
    if (!isLearning(word) || word.day === today || dayKey(word.createdAt) === today) return [];
    const { forms } = word.set;
    const use = uses.find((u) => usesForm(u.text, forms) && !usesForm(u.seen, forms));
    const text = use && sentenceWith(use.text, forms);
    return use && text ? [{ word, own: { text: text.slice(0, 300), where: use.where, at: now } }] : [];
  });
}
