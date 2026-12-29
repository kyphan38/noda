// noda - Progress by week: mistakes in talks and dictation lines right at the first try. Pure.
import { practiceDay, type Days } from '@/lib/days';
import type { ScorePoint } from '@/lib/speaking-stats';
import type { FixKind, TalkSession } from '@/lib/talk/types';

export const TREND_WEEKS = 12;
/** A week with less than this says little, so it has no point. */
export const MIN_WEEK_WORDS = 100;
export const MIN_WEEK_LINES = 10;
/** Weeks a chart needs before it shows: fewer is not a trend. */
export const MIN_TALK_WEEKS = 2;
export const MIN_DICTATION_WEEKS = 3;

/** Real mistakes only. "natural" and "tone" fixes are for English that is already right. */
const MISTAKES: ReadonlySet<FixKind> = new Set<FixKind>(['grammar', 'word', 'vietlish']);

const DAY = 86_400_000;

/** The Monday of a YYYY-MM-DD day, which names its week. */
export function weekOf(day: string): string {
  const ts = Date.parse(day);
  const sinceMonday = (new Date(ts).getUTCDay() + 6) % 7;
  return new Date(ts - sinceMonday * DAY).toISOString().slice(0, 10);
}

/** When the first of the last TREND_WEEKS weeks began (ms), so the oldest point is a whole week. */
export function trendStart(now: number): number {
  const monday = Date.parse(weekOf(practiceDay(now))) - (TREND_WEEKS - 1) * 7 * DAY;
  return monday - 7 * 3_600_000; // midnight in Vietnam, like practiceDay
}

type Sum = { part: number; whole: number };

/** One point per week with enough data, oldest first. `n` is how much it was measured on. */
function weekPoints(items: Iterable<{ day: string } & Sum>, minWhole: number, score: (s: Sum) => number): ScorePoint[] {
  const weeks = new Map<string, Sum>();
  for (const { day, part, whole } of items) {
    const week = weekOf(day);
    const sum = weeks.get(week) ?? { part: 0, whole: 0 };
    weeks.set(week, { part: sum.part + part, whole: sum.whole + whole });
  }
  return [...weeks]
    .filter(([, s]) => s.whole >= minWhole)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([label, s]) => ({ label, score: score(s), n: s.whole }));
}

/** Mistakes per 100 words said. Fixes marked "I said it right" are not counted. */
export function talkMistakeWeeks(sessions: readonly Pick<TalkSession, 'startedAt' | 'turns'>[]): ScorePoint[] {
  const items = sessions.map((s) => ({
    day: practiceDay(s.startedAt),
    part: s.turns.reduce((n, t) => n + t.review.fixes.filter((f, i) => MISTAKES.has(f.kind) && !t.dismissedFixes?.includes(i)).length, 0),
    whole: s.turns.reduce((n, t) => n + t.transcript.split(/\s+/).filter(Boolean).length, 0),
  }));
  return weekPoints(items, MIN_WEEK_WORDS, ({ part, whole }) => Math.round((part / whole) * 1000) / 10);
}

/** Percent of new dictation lines right at the first try. Gaps apart: it is easier. */
export function dictationWeeks(days: Days): { lines: ScorePoint[]; gaps: ScorePoint[] } {
  const points = (clean: 'dictClean' | 'gapClean', all: 'dictLines' | 'gapLines') =>
    weekPoints(
      [...days].map(([day, d]) => ({ day, part: d[clean] ?? 0, whole: d[all] ?? 0 })),
      MIN_WEEK_LINES,
      ({ part, whole }) => Math.round((part / whole) * 100)
    );
  return { lines: points('dictClean', 'dictLines'), gaps: points('gapClean', 'gapLines') };
}
