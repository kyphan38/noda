import { describe, expect, it } from 'vitest';
import { linePauseMs } from './line-pause';

describe('linePauseMs', () => {
  it('is the sentence length plus one second', () => {
    expect(linePauseMs({ start: 10, end: 12.5 })).toBe(3500);
  });
  it('caps long sentences and never goes below the extra second', () => {
    expect(linePauseMs({ start: 0, end: 60 })).toBe(15000);
    expect(linePauseMs({ start: 5, end: 5 })).toBe(1000);
  });
});
