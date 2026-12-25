// noda - Talk: numbers across talks (this week, old vs new). Pure.

import { PATTERN_LABELS } from './mistake-bank';
import { countFillers, wordsPerMinute } from './session';
import type { TalkSession } from './types';

const DAY = 86_400_000;

const practiced = (sessions: TalkSession[]) => sessions.filter((s) => s.turns.length > 0);

export type WeekSummary = {
  talks: number;
  answers: number;
  minutes: number;
  wpm: number;
  phrasesUsed: number;
  topPatterns: { pattern: string; label: string; n: number }[];
};

/** The last 7 days. Fixes marked "I said it right" are not counted. */
export function weekSummary(sessions: TalkSession[], now: number): WeekSummary {
  const week = practiced(sessions).filter((s) => s.startedAt > now - 7 * DAY);
  const turns = week.flatMap((s) => s.turns);
  const seconds = turns.reduce((n, t) => n + t.seconds, 0);
  const counts = new Map<string, number>();
  for (const t of turns)
    t.review.fixes.forEach((f, i) => {
      if ((t.dismissedFixes ?? []).includes(i) || !PATTERN_LABELS[f.pattern]) return;
      counts.set(f.pattern, (counts.get(f.pattern) ?? 0) + 1);
    });
  return {
    talks: week.length,
    answers: turns.length,
    minutes: Math.round(seconds / 60),
    wpm: wordsPerMinute(turns.map((t) => t.transcript).join(' '), seconds),
    phrasesUsed: new Set(week.flatMap((s) => s.turns.flatMap((t) => t.usedPhraseIds.map((id) => `${s.topicId}:${id}`)))).size,
    topPatterns: [...counts]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([pattern, n]) => ({ pattern, label: PATTERN_LABELS[pattern], n })),
  };
}

export type TalkNumbers = { wordsPerAnswer: number; wpm: number; fixesPerAnswer: number; fillersPerAnswer: number; phrasesUsed: number };

/** The numbers compared when a talk is done again. */
export function talkNumbers(s: TalkSession): TalkNumbers {
  const n = Math.max(1, s.turns.length);
  const words = s.turns.reduce((a, t) => a + t.transcript.split(/\s+/).filter(Boolean).length, 0);
  const seconds = s.turns.reduce((a, t) => a + t.seconds, 0);
  const fixes = s.turns.reduce((a, t) => a + t.review.fixes.filter((_, i) => !(t.dismissedFixes ?? []).includes(i)).length, 0);
  return {
    wordsPerAnswer: Math.round(words / n),
    wpm: wordsPerMinute(s.turns.map((t) => t.transcript).join(' '), seconds),
    fixesPerAnswer: Math.round((fixes / n) * 10) / 10,
    fillersPerAnswer: Math.round((s.turns.reduce((a, t) => a + countFillers(t.transcript), 0) / n) * 10) / 10,
    phrasesUsed: new Set(s.turns.flatMap((t) => t.usedPhraseIds)).size,
  };
}
