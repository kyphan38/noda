import { describe, expect, it } from 'vitest';

import { dayKey } from '@/lib/daily-queue';
import type { Writing } from '@/lib/write/types';
import { agreeItems, buildBlindPrompt, checkWordSource, buildWordSetPrompt, enoughItems, FRESH_AFTER as SERVER_FRESH_AFTER, freshSet, isUsedUp, parseWordSet, usesForm as serverUsesForm, WordShapeError } from '../../../functions/src/lib/wordSet';
import { checkUseSentence, parseWordUse } from '../../../functions/src/lib/wordUse';
import { decideItems, rememberCue, situationFor } from './ask';
import { realUseInTalk, realUseInWriting, wordsMissedIn, wordsUsed } from './collect';
import { blankOut, isTyped, sentenceWith, usesForm, wordId } from './forms';
import { afterMiss, afterPass, askDrop, DAILY_WORDS, FRESH_AFTER, needsSet, newWord, pickDailyWords } from './schedule';
import { YOURS, type ReadyWord, type WordSet } from './types';

const DAY = 86_400_000;
const NOW = new Date(2026, 5, 10, 9).getTime();

const SET: WordSet = {
  base: 'flaky',
  meaning: 'sometimes working and sometimes not',
  forms: ['flaky', 'flakier'],
  partners: ['a flaky test', 'flaky internet'],
  near: { word: 'broken', line: 'flaky = sometimes works. broken = never works.' },
  items: [1, 2, 3, 4].flatMap((n) => [
    { text: `Right ${n} is ____ today.`, fits: true, why: 'yes' },
    { text: `Wrong ${n} is ____ now.`, fits: false, why: 'broken' },
  ]),
  situations: ['One.', 'Two.', 'Three.', 'Four.'],
};
const word = (p: Partial<ReadyWord> = {}): ReadyWord => ({ ...newWord({ id: 'flaky', word: 'flaky', sentence: 'We fixed a flaky test.', source: 'lesson' }, NOW - 5 * DAY), set: SET, ...p });

describe('forms', () => {
  const CASES: [string, string[], boolean][] = [
    ['It is Flaky.', ['flaky'], true],
    ['flakyness', ['flaky'], false],
    ['We wrapped this up today', ['wrap up', 'wrapped up'], true],
    ['We wrapped all of the old work up', ['wrapped up'], false],
    ['up we wrapped', ['wrapped up'], false],
    ['I’m on it', ["i'm on it"], true],
    ['a trade-off', ['trade-off'], true],
    ['', ['x'], false],
    ['anything', [''], false],
  ];
  it.each(CASES)('%s with %j: %s, the same on the server', (text, forms, want) => {
    expect(usesForm(text, forms)).toBe(want);
    expect(serverUsesForm(text, forms)).toBe(want);
  });

  it('cuts out the longest form, and only whole words', () => {
    expect(blankOut('Yesterday I ran into an issue.', ['ran', 'ran into an issue'])).toEqual({ before: 'Yesterday I ', answer: 'ran into an issue', after: '.' });
    expect(blankOut('It drank.', ['ran'])).toBeNull();
    expect(blankOut('A (b) c', ['(b)'])?.answer).toBe('(b)');
  });

  it('finds the sentence, checks typing, makes ids', () => {
    expect(sentenceWith('It broke. The test is flaky! Sorry.', ['flaky'])).toBe('The test is flaky!');
    expect(sentenceWith('Nothing here.', ['flaky'])).toBeNull();
    expect(isTyped(' Flaky. ', ['flaky'])).toBe(true);
    expect(isTyped('', [''])).toBe(false);
    expect(wordId("I'm on it")).toBe('im-on-it');
    expect(wordId('Café')).toBe('cafe');
    expect(wordId('!!')).toBe('');
    expect(wordId('a'.repeat(200))).toMatch(/^[a-z0-9-]{1,80}$/);
  });
});

describe('schedule', () => {
  it('goes 1, 3, 7, 21 days and then is yours', () => {
    let w = word({ due: 0 });
    const days = [];
    for (let i = 0; i < 4; i++) {
      const p = afterPass(w, NOW);
      days.push(p.due === 0 ? 0 : Math.round((p.due! - NOW) / DAY + 0.3));
      w = { ...w, ...p } as ReadyWord;
    }
    expect(days).toEqual([3, 7, 21, 0]);
    expect(w.step).toBe(YOURS);
  });

  it('asks again tomorrow, and goes one step back after two misses in a row', () => {
    const one = { ...word({ step: 2 }), ...afterMiss(word({ step: 2 }), NOW) };
    expect(one).toMatchObject({ step: 2, fails: 1, misses: 1, asked: 1 });
    expect(afterMiss(one, NOW)).toMatchObject({ step: 1, fails: 0, misses: 2 });
    expect(afterMiss(word({ step: 0, fails: 1 }), NOW).step).toBe(0);
    expect([0, 3, 4, 5, 8].filter(askDrop)).toEqual([4, 8]);
  });

  it('keeps the last five sentences, newest first', () => {
    const mine = Array.from({ length: 5 }, (_, i) => ({ text: `s${i}`, where: 'review' as const, at: i }));
    expect(afterPass(word({ mine }), NOW, { text: 'new', where: 'write', at: 9 }).mine!.map((m) => m.text)).toEqual(['new', 's0', 's1', 's2', 's3']);
  });

  it('picks due and ready words, longest waiting first', () => {
    const many = Array.from({ length: 6 }, (_, i) => word({ id: `w${i}`, due: NOW - i }));
    const skipped = [word({ id: 'later', due: NOW + 1 }), word({ id: 'yours', step: YOURS, due: 0 }), { ...word({ id: 'no-set', due: 0 }), set: undefined }];
    const got = pickDailyWords([...skipped, ...many], NOW);
    expect(got.map((w) => w.id)).toEqual(['w5', 'w4', 'w3', 'w2']);
    expect(got).toHaveLength(DAILY_WORDS);
  });
});

describe('questions', () => {
  it('shows the sentence first, then other cues', () => {
    expect(rememberCue(word())).toEqual({ before: 'We fixed a ', answer: 'flaky', after: ' test.' });
    expect(rememberCue(word({ asked: 1 }))).toEqual({ before: 'a ', answer: 'flaky', after: ' test' });
    expect(rememberCue(word({ sentence: '', set: { ...SET, partners: [] } })).answer).toBe('flaky');
  });

  it('has three different sentences, one or two of them right, and changes each time', () => {
    const counts = new Set<number>();
    for (let asked = 0; asked < 30; asked++) {
      const items = decideItems(word({ asked }));
      expect(new Set(items.map((i) => i.text)).size).toBe(3);
      counts.add(items.filter((i) => i.fits).length);
      expect(decideItems(word({ asked: asked + 1 })).map((i) => i.text).sort()).not.toEqual(items.map((i) => i.text).sort());
    }
    expect([...counts].sort()).toEqual([1, 2]);
  });

  it('gives Use and Bring back different situations', () => {
    const at = (step: 2 | 3, asked: number) => situationFor(word({ step, asked }));
    expect([at(2, 0), at(2, 1), at(3, 0), at(3, 1)]).toEqual([0, 1, 2, 3]);
    expect(situationFor(word({ step: 3, asked: 1, set: { ...SET, situations: ['a', 'b'] } }))).toBe(1);
  });
});

describe('real use', () => {
  const talk = (transcript: string, ai = 'How is it?') =>
    realUseInTalk({ turns: [{ transcript, ai: { text: ai }, review: { fixes: [] } }] } as never, [{ text: 'on track' }]);
  const used = (w: ReadyWord, uses = talk('Yes. The test is flaky again.')) => wordsUsed([w], uses, NOW);

  it('counts a word you used alone, with your sentence', () => {
    expect(used(word())[0].own).toEqual({ text: 'The test is flaky again.', where: 'speak', at: NOW });
  });

  it('does not count a word on the screen, twice a day, on its first day, or when it is yours', () => {
    expect(used(word(), talk('It is flaky.', 'Is the test flaky?'))).toEqual([]);
    expect(used(word({ set: { ...SET, forms: ['on track'] } }), talk('We are on track.'))).toEqual([]);
    expect(used(word({ day: dayKey(NOW) }))).toEqual([]);
    expect(used(word({ createdAt: NOW }))).toEqual([]);
    expect(used(word({ step: YOURS }))).toEqual([]);
  });

  it('takes the words you missed in a text, and never credits a second writing', () => {
    const w = {
      promptText: 'Tell them.',
      text: 'The door is stuck. Call me.',
      first: 'The test is flaky and the door is [bị kẹt].',
      check: { marks: [], gaps: [{ vi: 'bị kẹt', en: 'stuck', example: 'It is stuck.' }] },
    } as unknown as Writing;
    expect(wordsMissedIn(w)).toEqual([{ word: 'stuck', sentence: 'The door is stuck.', source: 'write' }]);
    expect(used(word(), realUseInWriting(w))).toHaveLength(1);
    expect(realUseInWriting({ ...w, redoOf: 'x' })).toEqual([]);
    const marked = { ...w, check: { ...w.check!, marks: [{ at: { start: 12, end: 17 } }] } } as unknown as Writing;
    expect(used(word(), realUseInWriting(marked))).toEqual([]);
  });
});

describe('new questions for a hard word', () => {
  const draft: WordSet = {
    ...SET,
    base: 'flakey',
    items: [1, 2, 3].flatMap((n) => [
      { text: `New ${n} is ____ today.`, fits: true, why: 'yes' },
      { text: `Other ${n} is ____ now.`, fits: false, why: 'broken' },
    ]),
    situations: ['One!', 'Five.', 'Six.'],
  };

  it('asks for them after the same number of reviews in the app and on the server', () => {
    expect(SERVER_FRESH_AFTER).toBe(FRESH_AFTER);
    for (const [asked, from, want] of [[3, undefined, false], [4, undefined, true], [7, 4, false], [8, 4, true]] as const) {
      const set = { ...SET, from };
      expect(needsSet(word({ asked, set }))).toBe(want);
      expect(isUsedUp(set, asked)).toBe(want);
    }
    expect(needsSet(word({ asked: 9, step: YOURS }))).toBe(false);
    expect(needsSet({ ...word(), set: undefined })).toBe(true);
    expect(isUsedUp(SET, 'x')).toBe(false);
  });

  it('keeps the word and drops what was asked before', () => {
    const got = freshSet({ ...draft, items: [...draft.items, SET.items[0], { text: 'A flakier one is ____ .', fits: true, why: '' }] }, SET);
    expect([got.base, got.meaning]).toEqual([SET.base, SET.meaning]);
    expect(got.items).toEqual(draft.items);
    expect(got.situations).toEqual(['Five.', 'Six.']);
    expect(() => freshSet(SET, SET)).toThrow(WordShapeError);
  });

  it('shows the model the old questions only when there are some', () => {
    const src = { word: 'flaky', sentence: '' };
    expect(buildWordSetPrompt(src, SET)).toContain('- Right 1 is ____ today.');
    expect(buildWordSetPrompt(src)).not.toContain('by heart. Keep');
  });
});

describe('the server parts', () => {
  const raw = (p: object = {}) => JSON.stringify({ ...SET, ...p });

  it('checks the word', () => {
    expect(checkWordSource({ word: ' roll  back ', sentence: 'x' })).toEqual({ word: 'roll back', sentence: 'x' });
    expect(() => checkWordSource({ word: '123' })).toThrow();
    expect(() => checkWordSource({ word: 'a'.repeat(61) })).toThrow();
  });

  it('drops what gives the word away and what is not a question', () => {
    const bad = [
      { text: 'A flaky test is ____.', fits: true, why: '' },
      { text: 'No blank here.', fits: true, why: '' },
      { text: 'Two ____ and ____.', fits: false, why: '' },
    ];
    const set = parseWordSet(raw({ items: [...bad, ...SET.items], situations: ['The flaky one. Tell them.', ...SET.situations] }), 'flaky');
    expect(set.items).toEqual(SET.items);
    expect(set.situations).toEqual(SET.situations);
  });

  it('refuses a set with too little in it', () => {
    expect(() => parseWordSet('{', 'flaky')).toThrow(WordShapeError);
    expect(() => parseWordSet(raw({ items: SET.items.filter((i) => i.fits) }), 'flaky')).toThrow(WordShapeError);
    expect(() => parseWordSet(raw({ meaning: 'a flaky thing' }), 'flaky')).toThrow(WordShapeError);
  });

  it('keeps only the sentences both looks agree on', () => {
    expect(buildBlindPrompt(SET)).not.toMatch(/true|false/);
    const answers = SET.items.map((x, i) => ({ n: i + 1, fits: i < 2 ? 'unsure' : x.fits ? 'yes' : 'no' }));
    const kept = agreeItems(JSON.stringify({ answers }), SET.items);
    expect(kept).toHaveLength(6);
    expect(enoughItems(kept)).toBe(true);
    expect(enoughItems(agreeItems('{}', SET.items))).toBe(false);
  });

  it('checks a sentence before the call, and its answer after', () => {
    expect(() => checkUseSentence('It is flaky', SET.forms)).toThrow('whole sentence');
    expect(() => checkUseSentence('The test is broken now', SET.forms)).toThrow('not in your sentence');
    const req = { sentence: 'The test are flaky today.', forms: SET.forms };
    const r = parseWordUse(JSON.stringify({ verdict: 'good', hint: 'x', why: 'Right.', example: 'My wifi is flaky.', wrong: 'are', right: 'is' }), req);
    expect(r).toEqual({ verdict: 'good', hint: '', why: 'Right.', example: 'My wifi is flaky.', slip: { wrong: 'are', right: 'is' } });
    expect(parseWordUse(JSON.stringify({ verdict: 'form', why: 'w', wrong: 'flaky', right: 'flake', example: 'No.' }), req)).toMatchObject({ slip: null, example: '', hint: 'Look at the words around it.' });
    expect(() => parseWordUse('{"verdict":"maybe","why":"x"}', req)).toThrow(WordShapeError);
  });
});
