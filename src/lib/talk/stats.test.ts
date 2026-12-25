import { describe, expect, it } from 'vitest';
import { talkNumbers, weekSummary } from './stats';
import type { TalkFix, TalkSession, TalkTurn } from './types';

const DAY = 86_400_000;
const NOW = new Date(2026, 10, 20, 12).getTime();

const turn = (transcript: string, seconds: number, fixes: TalkFix[] = [], usedPhraseIds: string[] = [], dismissedFixes: number[] = []): TalkTurn => ({
  ai: { text: '', curveball: false },
  transcript,
  seconds,
  review: { correct: '', natural: '', levelUp: '', fixes },
  usedPhraseIds,
  dismissedFixes,
});
const session = (daysAgo: number, turns: TalkTurn[] = [turn('hi there', 1)], topicId = 't'): TalkSession => ({
  id: `s${daysAgo}-${Math.random()}`,
  topicId,
  setIndex: 0,
  scenarioId: 's0',
  level: 'B2',
  mode: 'instant',
  selfRepair: true,
  turns,
  startedAt: NOW - daysAgo * DAY,
});
const fix = (pattern: string): TalkFix => ({ kind: 'grammar', wrong: 'a', right: 'b', why: '', pattern });

describe('weekSummary', () => {
  it('sums the last 7 days and ranks mistake types', () => {
    const w = weekSummary(
      [
        session(1, [turn('one two three four five six', 60, [fix('verb_tense'), fix('article'), fix('other')], ['p0']), turn('a b c', 60, [fix('verb_tense'), fix('article')], ['p0'], [1])]),
        session(2, [turn('x y z', 60, [fix('verb_tense')], ['p0'])], 'u'),
        session(9, [turn('old', 600, [fix('plural_s')])]),
      ],
      NOW,
    );
    expect(w).toEqual({
      talks: 2,
      answers: 3,
      minutes: 3,
      wpm: 4,
      phrasesUsed: 2,
      topPatterns: [
        { pattern: 'verb_tense', label: 'Verb tense', n: 3 },
        { pattern: 'article', label: 'a / an / the', n: 1 },
      ],
    });
  });
});

describe('talkNumbers', () => {
  it('gives per-answer numbers', () => {
    const n = talkNumbers(session(0, [turn('a b c um', 2, [fix('x'), fix('y')], ['p0'], [1]), turn('e f', 2, [], ['p0', 'p1'])]));
    expect(n).toEqual({ wordsPerAnswer: 3, wpm: 90, fixesPerAnswer: 0.5, fillersPerAnswer: 0.5, phrasesUsed: 2 });
  });
});
