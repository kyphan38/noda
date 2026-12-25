import { describe, expect, it } from 'vitest';
import { addSessionFixes, applyWarmupAnswer, GRADUATE_STREAK, patternLabel, pickWarmup, topPattern, type TalkMistake } from './mistake-bank';
import type { TalkFix, TalkTurn } from './types';

const fix = (wrong: string, pattern: string): TalkFix => ({ kind: 'grammar', wrong, right: `${wrong}!`, why: 'because', pattern });
const turn = (fixes: TalkFix[], dismissedFixes: number[] = []): TalkTurn => ({
  ai: { text: '', curveball: false },
  transcript: '',
  seconds: 0,
  review: { correct: '', natural: '', levelUp: '', fixes },
  usedPhraseIds: [],
  dismissedFixes,
});
const entry = (pattern: string, hits: number, extra: Partial<TalkMistake> = {}): TalkMistake => ({
  pattern,
  hits,
  cleanStreak: 0,
  graduated: false,
  examples: [{ wrong: `${pattern} wrong`, right: `${pattern} right`, why: '', sessionId: 's', at: 0 }],
  updatedAt: 0,
  ...extra,
});

describe('addSessionFixes', () => {
  it('counts fixes per pattern, skips dismissed and other, resets the streak', () => {
    const bank = new Map([['verb_tense', entry('verb_tense', 3, { cleanStreak: 4 })]]);
    const out = addSessionFixes(bank, [turn([fix('I go', 'verb_tense'), fix('x', 'other')]), turn([fix('I am go', 'verb_tense'), fix('a cat', 'article')], [1])], 's2', 10);
    const tense = out.find((m) => m.pattern === 'verb_tense')!;
    expect(out.map((m) => m.pattern)).toEqual(['verb_tense']);
    expect(tense.hits).toBe(5);
    expect(tense.cleanStreak).toBe(0);
    expect(tense.examples.map((e) => e.wrong)).toEqual(['I am go', 'I go', 'verb_tense wrong']);
  });
  it('does not repeat the same wrong words', () => {
    const out = addSessionFixes(new Map(), [turn([fix('I GO', 'verb_tense')]), turn([fix('i go', 'verb_tense')])], 's', 1);
    expect(out[0].examples).toHaveLength(1);
    expect(out[0].hits).toBe(2);
  });
});

describe('pickWarmup', () => {
  it('takes the most frequent open patterns, newest first on a tie', () => {
    const bank = [entry('article', 2, { updatedAt: 5 }), entry('verb_tense', 7), entry('plural_s', 2, { updatedAt: 9 }), entry('tone', 9, { graduated: true })];
    expect(pickWarmup(bank, 3).map((w) => w.pattern)).toEqual(['verb_tense', 'plural_s', 'article']);
  });
});

describe('applyWarmupAnswer', () => {
  it('counts one right answer a day', () => {
    const noon = new Date(2026, 0, 1, 12).getTime();
    let m = entry('article', 1);
    for (let i = 0; i < GRADUATE_STREAK + 2; i++) m = applyWarmupAnswer(m, true, noon + i);
    expect(m.cleanStreak).toBe(1);
    expect(m.graduated).toBe(false);
  });
  it('moves to the next example after each answer', () => {
    const ex = (w: string) => ({ wrong: w, right: `${w}!`, why: '', sessionId: 's', at: 0 });
    let m = entry('article', 1, { examples: [ex('a'), ex('b')] });
    const seen: string[] = [];
    for (let i = 0; i < 3; i++) {
      seen.push(pickWarmup([m])[0].wrong);
      m = applyWarmupAnswer(m, true, i);
    }
    expect(seen).toEqual(['a', 'b', 'a']);
  });
  it('graduates after enough right answers in a row and resets on a miss', () => {
    const day = (n: number) => new Date(2026, 0, n, 12).getTime();
    let m = entry('article', 1);
    for (let i = 1; i < GRADUATE_STREAK; i++) m = applyWarmupAnswer(m, true, day(i));
    expect(m.graduated).toBe(false);
    expect(applyWarmupAnswer(m, false, day(9)).cleanStreak).toBe(0);
    expect(applyWarmupAnswer(m, true, day(9)).graduated).toBe(true);
    expect(patternLabel('article')).toBe('a / an / the');
    expect(patternLabel('new_one')).toBe('new_one');
  });
});

describe('writing patterns', () => {
  const m = (pattern: string, hits: number, graduated = false): TalkMistake => ({ pattern, hits, cleanStreak: 0, graduated, updatedAt: 1, examples: [{ wrong: 'a', right: 'b', why: '', sessionId: 's', at: 1 }] });
  it('are named and watched, but not in the warm-up', () => {
    const bank = [m('article', 2), m('punctuation', 5), m('tone', 9, true)];
    expect(topPattern(bank)).toBe('punctuation');
    expect(topPattern([])).toBeNull();
    expect(pickWarmup(bank).map((w) => w.pattern)).toEqual(['article']);
  });
});
