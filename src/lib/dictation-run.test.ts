import { describe, expect, it } from 'vitest';
import { addRunAttempt, addRunMiss, emptyRun, finishRunLine, keepOldLine, resetRun } from './dictation-run';

describe('dictation run', () => {
  it('keeps the misses of a line and the first wrong try of each word', () => {
    let run = addRunMiss(emptyRun(), 1, 'to');
    run = addRunAttempt(run, 1, 'to', 'r');
    run = addRunAttempt(run, 1, 'to', 'ro');
    run = addRunAttempt(run, 1, 'to', 'r');
    run = addRunAttempt(run, 1, 'to', 'do');
    run = addRunMiss(run, 1, 'store');
    expect(run.lines[1]).toEqual({ n: 2, words: { to: 'ro', store: '' } });
  });
  it('does not change a finished line', () => {
    const done = finishRunLine(emptyRun(), 1, false);
    expect(done.lines[1]).toEqual({ n: 0, words: {}, done: true });
    expect(addRunMiss(done, 1, 'to')).toBe(done);
    expect(finishRunLine(done, 1, true)).toBe(done);
  });
  it('marks a line done in gaps', () => {
    expect(finishRunLine(emptyRun(), 1, true).lines[1].gaps).toBe(true);
  });
  it('a line done before results were kept is not a first try when written again', () => {
    const old = keepOldLine(emptyRun(), 1);
    expect(old.lines[1].old).toBe(true);
    expect(finishRunLine(old, 1, false)).toBe(old);
    const done = finishRunLine(emptyRun(), 1, false);
    expect(keepOldLine(done, 1)).toBe(done);
  });
  it('keeps a word that is also an object key, like "constructor"', () => {
    expect(addRunAttempt(emptyRun(), 1, 'constructor', 'con')).toEqual(emptyRun());
    const run = addRunAttempt(addRunMiss(emptyRun(), 1, 'constructor'), 1, 'constructor', 'konstructor');
    expect(run.lines[1]).toEqual({ n: 1, words: { constructor: 'konstructor' } });
  });
  it('reset marks a lesson done before, and keeps the mark', () => {
    expect(resetRun(emptyRun(), false)).toEqual({ lines: {} });
    expect(resetRun(emptyRun(), true)).toEqual({ lines: {}, again: true });
    expect(resetRun({ lines: {}, again: true }, false).again).toBe(true);
  });
});
