import { describe, expect, it } from 'vitest';
import { practiceDay, type DayDoc } from './days';
import { dictationWeeks, talkMistakeWeeks, trendStart, weekOf } from './progress-stats';
import type { FixKind, TalkTurn } from './talk/types';

const turn = (words: number, kinds: FixKind[], dismissedFixes?: number[]): TalkTurn => ({
  ai: { text: '', curveball: false },
  transcript: Array(words).fill('word').join(' '),
  seconds: 1,
  review: { correct: '', natural: '', levelUp: '', fixes: kinds.map((kind) => ({ kind, wrong: '', right: '', why: '', pattern: '' })) },
  usedPhraseIds: [],
  dismissedFixes,
});
const at = (day: string) => Date.parse(`${day}T12:00:00+07:00`);

describe('weeks', () => {
  it('start on Monday, also over a new year', () => {
    expect(weekOf('2026-12-28')).toBe('2026-12-28');
    expect(weekOf('2027-01-03')).toBe('2026-12-28');
    expect(weekOf('2027-01-04')).toBe('2027-01-04');
  });

  it('go back 12 weeks to a Monday at midnight in Vietnam', () => {
    const start = trendStart(at('2026-12-29'));
    expect(practiceDay(start)).toBe('2026-10-12');
    expect(practiceDay(start - 1)).toBe('2026-10-11');
  });
});

describe('talkMistakeWeeks', () => {
  it('counts real mistakes per 100 words, week by week', () => {
    const sessions = [
      { startedAt: at('2026-12-22'), turns: [turn(100, ['grammar'])] },
      { startedAt: at('2026-12-15'), turns: [turn(80, ['grammar', 'word', 'vietlish'])] },
      { startedAt: at('2026-12-20'), turns: [turn(80, ['natural', 'tone', 'word'])] },
    ];
    expect(talkMistakeWeeks(sessions)).toEqual([
      { label: '2026-12-14', score: 2.5, n: 160 },
      { label: '2026-12-21', score: 1, n: 100 },
    ]);
  });

  it('leaves out fixes marked "I said it right", and weeks with few words', () => {
    const sessions = [
      { startedAt: at('2026-12-22'), turns: [turn(100, ['grammar', 'word'], [0])] },
      { startedAt: at('2026-12-15'), turns: [turn(99, ['grammar'])] },
      { startedAt: at('2026-12-08'), turns: [] },
    ];
    expect(talkMistakeWeeks(sessions)).toEqual([{ label: '2026-12-21', score: 1, n: 100 }]);
  });
});

describe('dictationWeeks', () => {
  it('gives the percent right at the first try, gaps apart, and skips weeks with few lines', () => {
    const days = new Map<string, DayDoc>([
      ['2026-12-28', { listen: 1, dictLines: 8, dictClean: 6, gapLines: 9, gapClean: 9 }],
      ['2026-12-30', { dictLines: 12, dictClean: 9 }],
      ['2027-01-04', { listen: 2, gapLines: 10, gapClean: 5 }],
    ]);
    expect(dictationWeeks(days)).toEqual({
      lines: [{ label: '2026-12-28', score: 75, n: 20 }],
      gaps: [{ label: '2027-01-04', score: 50, n: 10 }],
    });
  });
});
