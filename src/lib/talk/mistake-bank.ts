// noda - The mistake bank. Fixes from every talk and every piece of writing, grouped by pattern
// (verb tense, articles...). The next talk warms up on the top patterns;
// GRADUATE_STREAK right answers in a row, on different days, and a pattern is done. Pure.

import { dayKey } from '@/lib/daily-queue';

import type { TalkTurn } from './types';

export const GRADUATE_STREAK = 5;
export const MAX_EXAMPLES = 10;
export const WARMUP_COUNT = 4;

export type MistakeExample = { wrong: string; right: string; why: string; sessionId: string; at: number };

export type TalkMistake = {
  pattern: string;
  hits: number;
  cleanStreak: number;
  graduated: boolean;
  examples: MistakeExample[];
  updatedAt: number;
  /** Warm-up answers since the last new fix: picks which example comes next. */
  tries?: number;
  /** Local day of the last right answer that counted. */
  rightDay?: string;
};

export const PATTERN_LABELS: Record<string, string> = {
  plural_s: 'Plural -s',
  verb_tense: 'Verb tense',
  verb_form: 'Verb form',
  subject_verb: 'Subject and verb',
  article: 'a / an / the',
  preposition: 'Prepositions',
  word_order: 'Word order',
  missing_word: 'Missing words',
  word_choice: 'Word choice',
  collocation: 'Word partners',
  vietlish: 'Word-for-word from Vietnamese',
  tone: 'Tone',
  spelling: 'Spelling',
  linking: 'Linking ideas',
  punctuation: 'Punctuation',
  run_on: 'Two sentences stuck together',
  register: 'Too formal or too casual',
};

/** Only from writing. A typed or spoken answer cannot show them, so they are not in the warm-up. */
const WRITE_ONLY = new Set(['spelling', 'linking', 'punctuation', 'run_on', 'register']);

export const patternLabel = (p: string) => PATTERN_LABELS[p] ?? p;

/**
 * Adds a finished talk's fixes (not the ones marked "I said it right") to the
 * bank. "other" is left out: it groups nothing. Returns only changed entries.
 */
export function addSessionFixes(bank: Map<string, TalkMistake>, turns: TalkTurn[], sessionId: string, now: number): TalkMistake[] {
  return addFixes(bank, turns.flatMap((t) => t.review.fixes.filter((_, i) => !(t.dismissedFixes ?? []).includes(i))), sessionId, now);
}

type Fix = { pattern: string; wrong: string; right: string; why: string };

/** Adds fixes from one talk or one piece of writing (`sourceId`). */
export function addFixes(bank: Map<string, TalkMistake>, fixes: readonly Fix[], sourceId: string, now: number): TalkMistake[] {
  const changed = new Map<string, TalkMistake>();
  for (const f of fixes) {
    if (!PATTERN_LABELS[f.pattern]) continue;
    const prev = changed.get(f.pattern) ?? bank.get(f.pattern);
    const example = { wrong: f.wrong, right: f.right, why: f.why, sessionId: sourceId, at: now };
    const examples = [example, ...(prev?.examples ?? []).filter((e) => e.wrong.toLowerCase() !== f.wrong.toLowerCase())].slice(0, MAX_EXAMPLES);
    changed.set(f.pattern, { pattern: f.pattern, hits: (prev?.hits ?? 0) + 1, cleanStreak: 0, graduated: false, examples, updatedAt: now, tries: 0, rightDay: '' });
  }
  return [...changed.values()];
}

/** The open pattern you get wrong most: what to look out for while writing. */
export function topPattern(bank: readonly TalkMistake[]): string | null {
  const open = bank.filter((m) => !m.graduated).sort((a, b) => b.hits - a.hits || b.updatedAt - a.updatedAt);
  return open[0]?.pattern ?? null;
}

export type WarmupItem = { pattern: string; wrong: string; right: string; why: string };

/** One example from each of the most frequent open patterns; the newest first, then a different one each time. */
export function pickWarmup(bank: TalkMistake[], n = WARMUP_COUNT): WarmupItem[] {
  return bank
    .filter((m) => !m.graduated && m.examples.length > 0 && !WRITE_ONLY.has(m.pattern))
    .sort((a, b) => b.hits - a.hits || b.updatedAt - a.updatedAt)
    .slice(0, n)
    .map((m) => {
      const e = m.examples[(m.tries ?? 0) % m.examples.length];
      return { pattern: m.pattern, wrong: e.wrong, right: e.right, why: e.why };
    });
}

/** A right answer counts once a day per pattern; a wrong one starts the streak again. */
export function applyWarmupAnswer(m: TalkMistake, right: boolean, now: number): TalkMistake {
  const today = dayKey(now);
  const counts = right && m.rightDay !== today;
  const cleanStreak = right ? m.cleanStreak + (counts ? 1 : 0) : 0;
  return {
    ...m,
    cleanStreak,
    graduated: cleanStreak >= GRADUATE_STREAK,
    updatedAt: now,
    tries: (m.tries ?? 0) + 1,
    rightDay: counts ? today : (m.rightDay ?? ''),
  };
}
