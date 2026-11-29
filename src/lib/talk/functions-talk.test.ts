import { describe, expect, it } from 'vitest';

import { checkHintRequest, MAX_HINTS, parseHints } from '../../../functions/src/lib/talkHint';
import {
  checkWrapRequest,
  mergeMemory,
  parseWrap,
  WrapShapeError,
} from '../../../functions/src/lib/talkWrap';

describe('functions/src/lib/talkHint', () => {
  it('validates hint requests and drops hints longer than 8 words', () => {
    const req = checkHintRequest({
      topicId: 'daily-standup',
      aiLine: 'What blocked the deploy?',
      idea: '  waiting   for database migration ',
    });
    expect(req).toEqual({
      topicId: 'daily-standup',
      aiLine: 'What blocked the deploy?',
      idea: 'waiting for database migration',
    });
    expect(() => checkHintRequest({ topicId: 'BAD_ID', aiLine: 'Hi', idea: 'ok' })).toThrow('Bad topic id.');

    const hints = parseHints(
      JSON.stringify({
        hints: [
          { text: 'held up by', use: 'say what caused the delay' },
          { text: 'this hint has way more than eight words inside it', use: 'too long' },
          { text: 'waiting on a migration', use: 'name the blocker' },
          { text: 'as soon as it finishes', use: 'give next step' },
          { text: 'extra fourth chunk', use: 'capped at MAX_HINTS' },
        ],
      }),
    );
    expect(hints).toHaveLength(MAX_HINTS);
    expect(hints.map((h) => h.text)).toEqual([
      'held up by',
      'waiting on a migration',
      'as soon as it finishes',
    ]);
  });
});

describe('functions/src/lib/talkWrap', () => {
  it('merges memory case-insensitively with newest last and caps length', () => {
    const merged = mergeMemory(
      [
        { fact: 'Works on backend', at: 1 },
        { fact: 'Lives in HCMC', at: 2 },
      ],
      ['works on backend', 'Moving next month'],
      10,
      2,
    );
    expect(merged).toEqual([
      { fact: 'works on backend', at: 10 },
      { fact: 'Moving next month', at: 10 },
    ]);
  });

  it('validates wrap requests and checks turn/target/known ids in parseWrap', () => {
    const req = checkWrapRequest({
      sessionId: 'sess-123',
      known: [
        { key: 'topic-a__p1', text: 'figure out' },
        { key: 'bad key', text: 'ignored' },
      ],
    });
    expect(req.known).toEqual([{ key: 'topic-a__p1', text: 'figure out' }]);

    const wrap = parseWrap(
      JSON.stringify({
        missedChances: [
          { turn: 0, phraseId: 'p1', said: 'find the reason', better: 'figure out the reason' },
          { turn: 9, phraseId: 'p1', said: 'out of range', better: 'ignored' },
        ],
        swaps: [
          { from: 'big', to: 'major', why: 'natural with outage' },
          { from: 'same', to: 'SAME', why: 'dropped identical word' },
        ],
        closingPicks: [
          { turn: 1, idea: 'say deploy waited on tests', target: 'The deploy waited on tests.' },
          { turn: 1, idea: 'duplicate turn ignored', target: 'Ignored.' },
        ],
        activeKeys: ['topic-a__p1', 'unknown__p2', 'topic-a__p1'],
        focus: 'Use past tense for finished deploys.',
        remember: ['Works on payment services'],
      }),
      2,
      ['p1'],
      ['topic-a__p1'],
    );

    expect(wrap.missedChances).toHaveLength(1);
    expect(wrap.swaps).toEqual([{ from: 'big', to: 'major', why: 'natural with outage' }]);
    expect(wrap.closingPicks).toHaveLength(1);
    expect(wrap.activeKeys).toEqual(['topic-a__p1']);

    expect(() => parseWrap('{"closingPicks":[]}', 2, ['p1'], [])).toThrow(WrapShapeError);
  });
});
