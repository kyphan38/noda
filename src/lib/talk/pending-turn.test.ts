import { describe, expect, it } from 'vitest';

import { applyTurnResult, pendingTurnState } from './pending-turn';
import type { TalkSession, TalkTurnResult } from './types';

const base: TalkSession = {
  id: 's1',
  topicId: 't1',
  setIndex: 0,
  scenarioId: 's1',
  level: 'B2',
  mode: 'instant',
  selfRepair: true,
  turns: [],
  startedAt: 1,
};
const result: TalkTurnResult = {
  transcript: 'hello',
  seconds: 3,
  reply: { text: 'next', curveball: false, ideas: ['a'] },
  review: { correct: '', natural: '', levelUp: '', fixes: [] },
  usedPhraseIds: [],
};

describe('pendingTurnState', () => {
  it('applies a finished check for the next answer', () => {
    expect(pendingTurnState({ ...base, pendingTurn: { index: 0, result } }, 10)).toBe('result');
  });
  it('waits while a check runs', () => {
    expect(pendingTurnState({ ...base, pendingTurn: { index: 0, until: 20 } }, 10)).toBe('running');
  });
  it('ignores an expired run, an old answer and an ended talk', () => {
    expect(pendingTurnState({ ...base, pendingTurn: { index: 0, until: 5 } }, 10)).toBeNull();
    expect(pendingTurnState({ ...base, pendingTurn: { index: 3, result } }, 10)).toBeNull();
    expect(pendingTurnState({ ...base, endedAt: 9, pendingTurn: { index: 0, result } }, 10)).toBeNull();
  });
});

describe('applyTurnResult', () => {
  it('adds the turn and sets the reply as the next line', () => {
    const out = applyTurnResult(base, { text: 'q', curveball: false, ideas: [] }, result, 'share');
    expect(out.session.turns).toHaveLength(1);
    expect(out.session.turns[0].transcript).toBe('hello');
    expect(out.reply).toEqual({ text: 'next', curveball: false, ideas: ['a'], kind: 'share' });
    expect(out.session.next).toEqual(out.reply);
  });
});
