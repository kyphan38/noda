import { describe, expect, it } from 'vitest';
import { dayStreak, doneToday, nextSkill, practiceDay, weekDots, withOldTalks, type Days } from './days';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 25, 5); // 12:00 in Vietnam
const ago = (n: number) => practiceDay(NOW - n * DAY);
const days = (...rows: [number, object][]): Days => new Map(rows.map(([n, d]) => [ago(n), d]));

describe('practiceDay', () => {
  it('turns over at midnight in Vietnam', () => {
    expect(practiceDay(Date.UTC(2026, 11, 24, 16, 59))).toBe('2026-12-24');
    expect(practiceDay(Date.UTC(2026, 11, 24, 17, 0))).toBe('2026-12-25');
  });
});

describe('weekDots', () => {
  it('counts days, not times, in the last 7 days', () => {
    expect(weekDots(days([0, { listen: 5 }], [6, { listen: 1 }], [7, { listen: 1 }]), 'listen', NOW)).toBe(2);
  });
  it('stops at 4', () => {
    expect(weekDots(days(...[0, 1, 2, 3, 4, 5].map((n): [number, object] => [n, { talk: 1 }])), 'talk', NOW)).toBe(4);
  });
});

describe('dayStreak', () => {
  it('counts any skill', () => {
    expect(dayStreak(days([0, { listen: 1 }], [1, { review: 1 }], [2, { talk: 1 }]), NOW)).toBe(3);
  });
  it('does not break on an unfinished today or 2 rest days', () => {
    expect(dayStreak(days([1, { talk: 1 }], [4, { talk: 1 }]), NOW)).toBe(2);
  });
  it('breaks on a third miss in 7 days', () => {
    expect(dayStreak(days([0, { talk: 1 }], [4, { talk: 1 }]), NOW)).toBe(1);
  });
  it('is 0 with nothing', () => expect(dayStreak(new Map(), NOW)).toBe(0));
});

describe('withOldTalks', () => {
  it('adds talks with an answer and keeps counted days', () => {
    const d = withOldTalks(days([0, { talk: 3, listen: 1 }]), [
      { startedAt: NOW, turns: [1] },
      { startedAt: NOW - DAY, turns: [1] },
      { startedAt: NOW - 2 * DAY, turns: [] },
    ]);
    expect(d.get(ago(0))).toEqual({ talk: 3, listen: 1 });
    expect(d.get(ago(1))).toEqual({ talk: 1 });
    expect(d.has(ago(2))).toBe(false);
  });
});

describe('nextSkill', () => {
  it('picks the least practiced', () => {
    expect(nextSkill(days([1, { listen: 1, review: 1 }]), ['review', 'listen', 'talk'], NOW)).toBe('talk');
  });
  it('leaves what was done today for last', () => {
    const d = days([0, { talk: 1 }], [1, { listen: 1 }], [2, { listen: 1 }]);
    expect(doneToday(d, 'talk', NOW)).toBe(true);
    expect(nextSkill(d, ['listen', 'talk'], NOW)).toBe('listen');
  });
  it('keeps the given order on a tie, and handles nothing ready', () => {
    expect(nextSkill(new Map(), ['review', 'listen'], NOW)).toBe('review');
    expect(nextSkill(new Map(), [], NOW)).toBeNull();
  });
});
