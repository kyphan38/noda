import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { findInternalData } from '@/lib/talk/internal-data';
import { answerFor, assemble, buildCards, gapLeft, judgeCard, markedPieces, marksToFixes, onlyThisSentence, openingText, outcomesAfter, ownCard, sameWords, scoreOf } from './marks';
import { finishedPieces, helpOffer, ownWords, paragraphs, partAfter, pickNewer, redoOffer, sameText, waitingParts, withPrior } from './progress';
import { checkExtras, joinParts, ownTask, promptTextOf, taskOf, WRITE_GROUPS, WRITE_PROMPTS } from './prompts';
import { toRemember } from './remember';
import { findSmells } from './smell';
import type { Outcome, WriteCheck, WriteHelp, WriteMark, Writing } from './types';

const FIRST = 'I go to office yesterday. The deploy is [bị kẹt] since Monday.\nAll good now.';
const span = (s: string, t = FIRST) => ({ start: t.indexOf(s), end: t.indexOf(s) + s.length });
const mark = (quote: string, right: string, sentence: string, t = FIRST): WriteMark => {
  const s = span(sentence, t);
  const start = s.start + sentence.indexOf(quote);
  return { sentence: s, at: { start, end: start + quote.length }, pattern: 'other', hint: 'h', right, why: 'w' };
};
const S1 = 'I go to office yesterday.';
const S2 = 'The deploy is [bị kẹt] since Monday.';
const check = (over: Partial<WriteCheck> = {}): WriteCheck => ({
  marks: [mark('to office', 'to the office', S1), mark('go', 'went', S1)],
  polish: [],
  gaps: [{ sentence: span(S2), vi: 'bị kẹt', en: 'stuck', example: '' }],
  order: '',
  question: '',
  good: '',
  ...over,
});
const one = (sentence: string, quote: string, right: string) => buildCards(sentence, check({ marks: [mark(quote, right, sentence, sentence)], gaps: [] }))[0];

describe('cards', () => {
  const cards = buildCards(FIRST, check());
  it('groups marks and brackets by sentence, in order', () => {
    expect(cards.map((c) => [c.text, c.marks.length, c.gaps.length])).toEqual([[S1, 2, 0], [S2, 0, 1]]);
    expect(markedPieces(cards[0]).filter((p) => p.marked).map((p) => p.text)).toEqual(['go', 'to office']);
    expect(markedPieces(cards[0]).map((p) => p.text).join('')).toBe(S1);
    expect(answerFor(cards[0])).toBe('I went to the office yesterday.');
  });
  it('judges each mark at its own place', () => {
    expect(judgeCard(cards[0], S1)).toEqual(['same', 'same']);
    expect(judgeCard(cards[0], 'I went to the office yesterday')).toEqual(['right', 'right']);
    expect(judgeCard(cards[0], 'I went to office yesterday.')).toEqual(['right', 'same']);
    expect(judgeCard(cards[0], 'I came to the office yesterday.')).toEqual(['other', 'right']);
  });
  it('handles removed words, signs and capitals', () => {
    const removed = one('We discussed about the plan.', 'about', '');
    expect(answerFor(removed)).toBe('We discussed the plan.');
    expect(judgeCard(removed, 'We discussed the plan.')).toEqual(['right']);
    expect(judgeCard(removed, removed.text)).toEqual(['same']);
    const about = one('We discussed about the plan.', 'discussed about', 'discussed');
    expect(['We discussed the plan.', 'We discussed on the plan.', 'We discussed our plan.'].map((x) => judgeCard(about, x)[0])).toEqual(['right', 'other', 'right']);
    const sign = one('It failed, we rolled back.', 'failed, we', 'failed. We');
    expect(judgeCard(sign, 'It failed. We rolled back.')).toEqual(['right']);
    expect(judgeCard(sign, sign.text)).toEqual(['same']);
    const capital = one('See you on monday then.', 'monday', 'Monday');
    expect(judgeCard(capital, 'See you on Monday then.')).toEqual(['right']);
    expect(judgeCard(capital, capital.text)).toEqual(['same']);
    expect(judgeCard(one('Informations are here.', 'Informations are', 'Information is'), 'Information is here.')).toEqual(['right']);
  });
  it('knows a bracket that is still there', () => {
    expect(gapLeft(cards[1], S2)).toBe(true);
    expect(gapLeft(cards[1], S2.normalize('NFD'))).toBe(true);
    expect(gapLeft(cards[1], 'The deploy has been stuck since Monday.')).toBe(false);
  });
  it('puts the piece back together, also halfway', () => {
    const r = [{ text: 'I went in.', outcomes: [] }, { text: 'It is stuck.', outcomes: [] }];
    expect(assemble(FIRST, cards, r)).toBe('I went in. It is stuck.\nAll good now.');
    expect(assemble(FIRST, cards, r.slice(0, 1))).toBe(`I went in. ${S2}\nAll good now.`);
    expect(assemble(FIRST, cards, [])).toBe(FIRST);
  });
  it('does not repeat a neighbour typed along with the sentence', () => {
    const t = 'Hey bro, I am going to solo trip to your hometown (Buôn Mê Thuột) next week to unwind. Will you be there?';
    const s1 = t.slice(0, t.indexOf(' Will'));
    const one = buildCards(t, check({ marks: [mark('going to solo trip', 'going to take a solo trip', s1, t)], gaps: [] }));
    const right = t.replace('to solo', 'to take a solo');
    expect(assemble(t, one, [{ text: right, outcomes: ['self'] }])).toBe(right);
    expect(assemble(t, one, [{ text: right.replace(' Will you be there?', ''), outcomes: ['self'] }])).toBe(right);
  });
  it('drops the neighbours on both sides, as first written or as already fixed', () => {
    const r = [{ text: 'I went in.', outcomes: [] }, { text: 'I went in. It is stuck. all good now', outcomes: [] }];
    expect(assemble(FIRST, cards, r)).toBe('I went in. It is stuck.\nAll good now.');
    expect(onlyThisSentence(`${S1} It is stuck.`, `${S1} `, '')).toBe('It is stuck.');
  });
  it('keeps new sentences, and a sentence split in two', () => {
    expect(onlyThisSentence('It broke. We fixed it.', '', ' All good now.')).toBe('It broke. We fixed it.');
    expect(onlyThisSentence('Thanks.', 'Thanks. ', ' Thanks.')).toBe('Thanks.');
  });
});

describe('a fix in another way', () => {
  const mine = 'My flight will land late night on 28th Dec';
  const own = ownCard(mine, [{ ...mark('late night', 'late at night', mine, mine) }]);
  it('works on the new sentence, not on the first one', () => {
    expect(answerFor(own)).toBe('My flight will land late at night on 28th Dec');
    expect(judgeCard(own, 'My flight will land late at night on 28th Dec.')).toEqual(['right']);
    expect(judgeCard(own, mine)).toEqual(['same']);
  });
  it('gives the first marks the end of the second round', () => {
    expect(outcomesAfter(['right', 'other', 'same'], ['self'])).toEqual(['self', 'self', 'self']);
    expect(outcomesAfter(['right', 'other'], ['self', 'shown'])).toEqual(['self', 'shown']);
    expect(outcomesAfter([], ['memory'])).toEqual([]);
  });
  it('takes a short form and its long form as the same answer', () => {
    const t = 'Would you like to have a coffee with me while I stay?';
    const c = buildCards(t, check({ marks: [mark('I stay', "I'm there", t, t)], gaps: [] }))[0];
    expect(judgeCard(c, 'Would you like to have a coffee with me while I am there')).toEqual(['right']);
    const d = "I dont know why.";
    expect(judgeCard(buildCards(d, check({ marks: [mark('dont', "don't", d, d)], gaps: [] }))[0], 'I do not know why.')).toEqual(['right']);
    expect(sameWords("It\u2019s fine, we can't and won't", 'it is fine we cannot and will not')).toBe(true);
    // The short form itself was the mistake.
    const e = 'The report says it is late.';
    const tone = buildCards(e, check({ marks: [mark('it is', "it's", e, e)], gaps: [] }))[0];
    expect(judgeCard(tone, e)).toEqual(['same']);
    expect(judgeCard(tone, "The report says it's late.")).toEqual(['right']);
  });
  it('compares words only', () => {
    expect(sameWords('It\u2019s late, OK?', "it's late ok")).toBe(true);
    expect(sameWords('I will land.', 'My flight will land.')).toBe(false);
  });
  it('puts back a last sign that was forgotten, so sentences do not run together', () => {
    const r = [{ text: 'I went to the office yesterday', outcomes: [] }, { text: 'The deploy is stuck since Monday!', outcomes: [] }];
    expect(assemble(FIRST, buildCards(FIRST, check()), r)).toBe('I went to the office yesterday. The deploy is stuck since Monday!\nAll good now.');
  });
});

describe('toRemember', () => {
  const piece = (over: Partial<Writing>) => ({ id: 'a', step: 0, createdAt: 1, first: FIRST, check: check({ polish: [{ sentence: span('All good now.'), better: 'All good now!', why: '' }] }), ...over }) as Writing;
  it('puts what needed the answer first, once each, with new words and natural sentences', () => {
    const r = toRemember([piece({ results: [{ text: '', outcomes: ['self', 'shown'] }] }), piece({ id: 'b', step: 1, check: check() })]);
    expect(r.fixes.map((f) => f.right)).toEqual(['I went to the office yesterday.', 'I went to the']);
    expect(r.words).toEqual([{ en: 'stuck', vi: 'bị kẹt' }]);
    expect(r.better).toEqual([{ mine: 'All good now.', better: 'All good now!' }]);
  });
  it('leaves out what was fine in your own way, and drafts', () => {
    expect(toRemember([piece({ results: [{ text: '', outcomes: ['kept', 'shown'] }] })]).fixes.map((f) => f.right)).toEqual(['I went to the office yesterday.']);
    expect(toRemember([piece({ first: undefined, check: undefined })])).toEqual({ fixes: [], words: [], better: [] });
  });
});

describe('openingText', () => {
  const open = (t: string, quote: string, right: string) => openingText(buildCards(t, check({ marks: [mark(quote, right, t, t)], gaps: [] }))[0]);
  const NY = 'I will be around there from 28th Dec to 3rd Jan which is through The New Year.';
  it('takes a long wrong part out and puts the caret there', () => {
    for (const q of ['which is through The New Year.', 'which is through The New Year']) {
      const o = open(NY, q, 'for the New Year holiday');
      expect(o.text).toBe('I will be around there from 28th Dec to 3rd Jan .');
      expect(o.text.slice(o.caret!)).toBe('.');
    }
    expect(open('It makes me feel very happy, really.', 'makes me feel very happy', 'is great')).toEqual({ text: 'It , really.', caret: 3 });
    expect(open('In the time of last week I ran.', 'In the time of last week', 'Recently')).toEqual({ text: ' I ran.', caret: 0 });
  });
  it('keeps small slips, removed words and sentences with more marks', () => {
    const t = 'I am going to solo trip there.';
    expect(open(t, 'going to solo trip', 'going to take a solo trip')).toEqual({ text: t, caret: null });
    expect(open(NY, 'which is through The New Year', '').caret).toBeNull();
    expect(open('I go to office.', 'go to', 'went to the').caret).toBeNull();
    expect(openingText(buildCards(FIRST, check())[0]).caret).toBeNull();
  });
});

describe('marksToFixes', () => {
  it('keeps a few words around each mistake, with the others already right', () => {
    expect(marksToFixes(FIRST, check(), []).map((f) => [f.wrong, f.right])).toEqual([['I go to the', 'I went to the'], ['I went to office yesterday.', 'I went to the office yesterday.']]);
  });
  it('stops at a bracket and leaves out what may be fine', () => {
    const t = 'My laptop is [bị treo] since monday now.';
    const c = check({ marks: [mark('monday', 'Monday', t, t)], gaps: [] });
    expect(marksToFixes(t, c, [])[0].wrong).toBe('since monday now.');
    expect(marksToFixes(t, c, [{ text: t, outcomes: ['kept'] }])).toEqual([]);
  });
});

const piece = (over: Partial<Writing> = {}): Writing => ({ id: 'a', kind: 'daily', promptText: '', level: 'B2', help: 2, text: FIRST, first: FIRST, check: check(), status: 'done', createdAt: 1, updatedAt: 1, doneAt: 1, ...over });
const results = (...outcomes: Outcome[]) => [{ text: 'x', outcomes }];

describe('progress', () => {
  it('counts what was fixed alone', () => {
    expect(scoreOf(results('self', 'kept', 'memory', 'shown'))).toEqual({ marks: 4, self: 1, needed: 2 });
    expect(scoreOf(undefined)).toEqual({ marks: 0, self: 0, needed: 0 });
  });
  it('offers to write a short piece again when half needed the answer', () => {
    expect(redoOffer(piece({ results: results('self', 'self', 'shown', 'memory') }))).toEqual({});
    expect(redoOffer(piece({ results: results('self', 'self', 'self', 'shown', 'memory') }))).toBeNull();
    expect(redoOffer(piece({ results: results('shown') }))).toBeNull();
    expect(redoOffer(piece({ results: results('shown', 'shown'), kind: 'own' }))).toBeNull();
    expect(redoOffer(piece({ results: results('shown', 'shown'), redoOf: 'b' }))).toBeNull();
  });
  it('offers only the worst paragraph of a long piece', () => {
    const p = (w: string) => Array(45).fill(w).join(' ');
    const first = `${p('one')}\n\n${p('two')} I go.`;
    const c = check({ marks: [mark('go', 'went', 'I go.', first)], gaps: [] });
    expect(paragraphs(first)).toHaveLength(2);
    expect(redoOffer(piece({ first, check: c, results: results('shown', 'shown') }))).toEqual({ part: 1 });
  });
  it('counts words that came from an answer', () => {
    const text = 'I went to the office.';
    expect(ownWords(piece({ text, results: results('self', 'self') }))).toBe(100);
    expect(ownWords(piece({ text, results: results('shown', 'shown') }))).toBe(80);
  });
  it('offers another help level, never past the ends', () => {
    const easy = (n: number, help: WriteHelp = 2) => Array.from({ length: n }, (_, i) => piece({ help, doneAt: 10 - i, results: results('self', 'self') }));
    const hard = (n: number) => easy(n).map((w) => ({ ...w, results: results('shown', 'shown') }));
    expect(helpOffer(easy(3), 2)).toBe(3);
    expect(helpOffer(easy(2), 2)).toBeNull();
    expect(helpOffer(easy(3, 4), 4)).toBeNull();
    // Small parts: two whole tasks first.
    expect(helpOffer(easy(5, 1), 1)).toBeNull();
    expect(helpOffer(easy(6, 1), 1)).toBe(2);
    expect(helpOffer(hard(2), 2)).toBe(1);
    expect(helpOffer([...easy(1, 3).map((w) => ({ ...w, doneAt: 9.5 })), ...easy(3)], 2)).toBeNull();
  });
  it('leads through a task in small parts', () => {
    const a = piece({ id: 'a', promptId: 'cafe', help: 1, step: 0, text: 'It is a cafe.' });
    expect(partAfter(a)).toEqual({ step: 1, prior: 'It is a cafe.' });
    const b = piece({ id: 'b', promptId: 'cafe', help: 1, step: 1, prior: 'It is a cafe.', text: 'It is loud.', createdAt: 2 });
    expect(waitingParts([a, b]).map((w) => w.id)).toEqual(['b']);
    expect(waitingParts([a, { ...b, status: 'draft' }])).toEqual([]);
    const c = piece({ id: 'c', promptId: 'cafe', help: 1, step: 2, prior: withPrior(b), text: 'I like it.', createdAt: 3 });
    expect(withPrior(c)).toBe('It is a cafe. It is loud. I like it.');
    expect(partAfter(c)).toBeNull();
    expect(waitingParts([a, b, c])).toEqual([]);
    expect(finishedPieces([a, b, c]).map((w) => w.id)).toEqual(['c']);
    expect(joinParts(['What. ', '', 'Why.'], 'pr')).toBe('What.\nWhy.');
  });
  it('keeps the copy that went further, then the newer one', () => {
    const draft = piece({ status: 'draft', check: undefined, first: undefined, updatedAt: 9, promptId: 'p' });
    expect(pickNewer(draft, piece({ status: 'checked' }))).toMatchObject({ status: 'checked', promptId: 'p' });
    expect(pickNewer({ ...draft, text: 'new' }, { ...draft, text: 'old', updatedAt: 5 })?.text).toBe('new');
    expect(pickNewer(undefined, draft)).toBe(draft);
  });
});

describe('prompts', () => {
  it('are clean, unique and fit the check', () => {
    expect(new Set(WRITE_PROMPTS.map((p) => p.id)).size).toBe(WRITE_PROMPTS.length);
    for (const g of WRITE_GROUPS) expect(WRITE_PROMPTS.filter((p) => p.group === g.id).length).toBeGreaterThanOrEqual(5);
    for (const p of WRITE_PROMPTS) {
      const text = promptTextOf(p);
      expect(text.length).toBeLessThan(800);
      // The server cuts the task at 800 characters.
      for (const step of [0, 1, 2]) expect(promptTextOf(p, step, 'word '.repeat(200)).length).toBeLessThan(800);
      expect(findInternalData(text)).toEqual([]);
      for (const t of [p.situation, ...(p.facts ?? []), ...p.goals, ...p.outline, ...p.asks, ...p.phrases]) expect(findSmells(t)).toEqual([]);
      expect(p.facts !== undefined).toBe(p.group !== 'daily' && p.group !== 'people');
    }
  });
  it('makes a task from your own line', () => {
    const t = ownTask('Ask for Monday off', 'my-1', 'chat');
    expect(promptTextOf(t, 1, 'Can I take Monday off?')).toContain('Ask for Monday off');
    expect(taskOf({ promptId: 'my-1', topic: 'Ask for Monday off', kind: 'work' })).toEqual(t);
    expect(taskOf({ promptId: 'cafe', kind: 'daily' })?.title).toBe('A place you go to often');
    expect(taskOf({ kind: 'own' })).toBeUndefined();
    for (const x of [...t.goals, ...t.outline, ...t.asks]) expect(findSmells(x)).toEqual([]);
  });
  it('uses the same smell list as the server', () => {
    const app = readFileSync('src/lib/write/smell.ts', 'utf8');
    expect(app.slice(app.indexOf('\n') + 1)).toBe(readFileSync('functions/src/lib/smell.ts', 'utf8'));
  });
});

describe('checkExtras', () => {
  const w = { promptId: 'late-migration', kind: 'work' as const };
  it('sends the goals for a whole text and the last small part, never for one part or paragraph', () => {
    expect(checkExtras(w).goals).toHaveLength(3);
    expect(checkExtras({ ...w, step: 1, prior: 'a' })).toEqual({ goals: [] });
    expect(checkExtras({ ...w, step: 2, prior: 'a b' })).toMatchObject({ prior: 'a b', goals: expect.arrayContaining(['Put the new date first.']) });
    expect(checkExtras({ ...w, part: 1 })).toEqual({ goals: [] });
    expect(checkExtras({ kind: 'own' })).toEqual({ goals: [] });
  });
});

describe('sameText', () => {
  const w = (id: string, createdAt: number, over: Partial<Writing> = {}) => ({ id, promptId: 'friend', createdAt, status: 'done', text: 'x', ...over }) as Writing;
  const ids = (list: Writing[]) => list.map((x) => x.id).sort();

  it('takes all parts of this text, with a rewrite, and not an older or newer round', () => {
    const old = [w('o0', 1, { step: 0 }), w('o1', 2, { step: 1 }), w('o2', 3, { step: 2 })];
    const now = [w('n0', 10, { step: 0 }), w('r0', 11, { step: 0, redoOf: 'n0' }), w('n1', 12, { step: 1 })];
    const other = w('z', 11, { step: 0, promptId: 'cafe' });
    const all = [...old, ...now, other];
    expect(ids(sameText(now[2], all))).toEqual(['n0', 'n1', 'r0']);
    expect(ids(sameText(old[0], all))).toEqual(['o0', 'o1', 'o2']);
    // A part that is not in the list yet.
    expect(ids(sameText(w('n2', 13, { step: 2 }), all))).toEqual(['n0', 'n1', 'n2', 'r0']);
  });

  it('is only the piece itself when it was not written in parts', () => {
    expect(ids(sameText(w('a', 5), [w('b', 4), w('c', 6, { step: 0 })]))).toEqual(['a']);
  });
});
