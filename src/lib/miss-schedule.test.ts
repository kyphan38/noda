import { describe, expect, it } from 'vitest';
import { isWaiting, nextReview, REVIEW_DAYS } from './miss-schedule';
import { isDue } from './miss-schedule';

const NOW = new Date(2026, 11, 30, 22, 15).getTime();

describe('nextReview', () => {
  it('waits longer after each right answer, then the line is done', () => {
    let item: { step?: number } = {};
    for (const [i, days] of REVIEW_DAYS.entries()) {
      const next = nextReview(item, 'clean', NOW);
      expect(next).toEqual({ step: i + 1, due: new Date(2026, 11, 30 + days).getTime() });
      item = next!;
    }
    expect(nextReview(item, 'clean', NOW)).toBeNull();
  });

  it('starts again tomorrow when it needed help', () => {
    expect(nextReview({ step: 3 }, 'helped', NOW)).toEqual({ step: 0, due: new Date(2026, 11, 31).getTime() });
    expect(nextReview({ step: REVIEW_DAYS.length }, 'helped', NOW)).not.toBeNull();
  });
});

describe('isWaiting', () => {
  it('waits only while the review day is ahead', () => {
    expect(isWaiting({}, NOW)).toBe(false);
    expect(isWaiting({ due: 0 }, NOW)).toBe(false);
    expect(isWaiting({ due: NOW + 1 }, NOW)).toBe(true);
    expect(isWaiting({ due: NOW }, NOW)).toBe(false);
  });
});

describe('isDue', () => {
  it('is false for a learned line and for one reviewed since', () => {
    expect(isDue({ n: 2 }, NOW)).toBe(true);
    expect(isDue(undefined, NOW)).toBe(false);
    expect(isDue({ n: 2, due: NOW + 1 }, NOW)).toBe(false);
  });
});
