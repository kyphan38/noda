import { describe, expect, it } from 'vitest';
import { bandFor, overallScore, scoreParts } from '../../functions/src/lib/speakingScore';
import type { SpeakingAttempt, SpeakingWordIssue } from '@/types';
import { paceNote, rescore } from './speaking-score';

const issue = (index: number, kind: SpeakingWordIssue['kind']): SpeakingWordIssue => ({ index, kind, heard: '', tip: '' });

const attempt = (o: Partial<SpeakingAttempt> = {}): SpeakingAttempt => ({
  id: 'a',
  version: 1,
  segmentId: '1-2',
  sentenceIds: [1, 2],
  referenceText: Array(40).fill('word').join(' '),
  score: 99,
  band: 'great',
  parts: { words: 1, sounds: 0.5, delivery: 1, pace: 1 },
  wordIssues: [],
  checks: [],
  criteria: { clarity: 5, stress: 4, intonation: 4 },
  fixes: [],
  learnerSeconds: 10,
  referenceSeconds: 10,
  model: 'm',
  createdAt: 1,
  ...o,
});

describe('rescore', () => {
  it('gives a saved attempt the same score the server gives a new one', () => {
    for (const wordCount of [1, 10, 25, 40, 60])
      for (const [wrong, missing] of [[0, 0], [2, 0], [4, 1], [0, 1], [0, 10]])
        for (const [stress, intonation] of [[1, 1], [2, 5], [3, 4], [5, 5]])
          for (const learnerSeconds of [0, 3, 6, 7, 10, 13, 17, 25]) {
            const issues = [
              ...Array.from({ length: wrong }, (_, i) => issue(i, 'mispronounced')),
              ...Array.from({ length: missing }, (_, i) => issue(wrong + i, 'missing')),
            ];
            const criteria = { clarity: 3, stress, intonation };
            const parts = scoreParts({ wordCount, issues, checks: [], criteria, learnerSeconds, referenceSeconds: 10 });
            const score = overallScore(parts);
            const again = rescore(attempt({ referenceText: Array(wordCount).fill('w').join(' '), wordIssues: issues, criteria, learnerSeconds }));
            expect(again).toMatchObject({ score, band: bandFor(score), parts: { words: parts.words, delivery: parts.delivery, pace: parts.pace } });
          }
  });

  it('gives 0 when no word of the text was said, whatever the levels', () => {
    for (const n of [1, 5, 40]) {
      const wordIssues = Array.from({ length: n }, (_, i) => issue(i, 'missing'));
      expect(rescore(attempt({ referenceText: Array(n).fill('w').join(' '), wordIssues })).score).toBe(0);
    }
  });

  it('keeps everything else', () => {
    const again = rescore({ ...attempt(), lessonId: 'l' });
    expect(again).toMatchObject({ id: 'a', lessonId: 'l', score: 90, parts: { sounds: 0.5 } });
  });
});

describe('paceNote', () => {
  it('speaks only when the speed is off', () => {
    const note = (learnerSeconds: number) => paceNote({ learnerSeconds, referenceSeconds: 10 });
    expect([6, 7, 13, 14, 17].map(note)).toEqual(['too fast', null, null, 'a bit slow', 'too slow']);
    expect(paceNote({ learnerSeconds: 5, referenceSeconds: 0 })).toBeNull();
  });
});
