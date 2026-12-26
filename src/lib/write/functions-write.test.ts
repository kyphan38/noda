import { describe, expect, it } from 'vitest';

import { findSmells, newSmells } from '../../../functions/src/lib/smell';
import {
  buildWriteCheckPrompt,
  checkWriteRequest,
  findOnce,
  hintLeaks,
  parseWriteCheck,
  PLAIN_HINTS,
  polishKeepsVoice,
  splitSentences,
  tooManyLost,
  WriteShapeError,
} from '../../../functions/src/lib/writeCheck';

import { buildWriteFixPrompt, checkFixRequest, parseWriteFix } from '../../../functions/src/lib/writeFix';

const TEXT = "Hi team, I go to office yesterday. The deploy is [bị kẹt] since Monday.\nI need approve from security e.g. from Lan before we ship it, so it can be late.";
const cut = (s: { start: number; end: number }, t = TEXT) => t.slice(s.start, s.end);
const answer = (over: object = {}) => JSON.stringify({ marks: [], polish: [], gaps: [], question: '', good: '', ...over });
const mark = (over: object) => ({ sentence: 1, quote: 'go', right: 'went', hint: 'When was this?', why: 'Past', pattern: 'verb_tense', ...over });

describe('splitSentences', () => {
  it('splits on ends and new lines, not on short forms, versions or list numbers', () => {
    expect(splitSentences(TEXT).map((s) => cut(s))).toEqual([
      'Hi team, I go to office yesterday.',
      'The deploy is [bị kẹt] since Monday.',
      'I need approve from security e.g. from Lan before we ship it, so it can be late.',
    ]);
    const list = '1. Restart v1.2 now.\n- check logs\n\n...';
    expect(splitSentences(list).map((s) => cut(s, list))).toEqual(['Restart v1.2 now.', 'check logs']);
  });
});

describe('writeFix', () => {
  const sentence = 'My flight will land late night on 28th Dec';
  const fixed = (...marks: object[]) => JSON.stringify({ marks });
  it('marks what is left in the new sentence', () => {
    const [m] = parseWriteFix(fixed(mark({ quote: 'late night', right: 'late at night', hint: 'A small word is missing.' })), sentence);
    expect(cut(m.at, sentence)).toBe('late night');
    expect(parseWriteFix(fixed(), sentence)).toEqual([]);
  });
  it('never calls a sentence correct when the marks did not fit', () => {
    expect(() => parseWriteFix(fixed(mark({ quote: 'not there' })), sentence)).toThrow();
    expect(() => parseWriteFix('no', sentence)).toThrow();
  });
  it('checks the request and keeps the offsets', () => {
    expect(checkFixRequest({ sentence: ` ${sentence}`, before: 'a  b', channel: 'x' })).toEqual({ sentence: ` ${sentence}`, before: 'a b', answer: '', task: '' });
    expect(() => checkFixRequest({ sentence: ' ...' })).toThrow();
    expect(buildWriteFixPrompt(checkFixRequest({ sentence, before: 'b', answer: 'a' }))).toContain(`1. ${sentence}`);
  });
});

describe('findOnce', () => {
  it('finds whole words that appear exactly once', () => {
    expect(findOnce('I have a plan', 'a')).toBe(7);
    expect(findOnce('a dog and a cat', 'a')).toBeNull();
    expect(findOnce("it's its own", 'it')).toBeNull();
    expect(findOnce('I don\u2019t know', "don't know")).toBe(2);
    expect(findOnce('it\u2019s its own', 'it')).toBeNull();
    expect(findOnce('Go now', 'go now')).toBe(0);
    expect(findOnce('abc', '')).toBeNull();
  });
});

describe('hintLeaks', () => {
  it('blocks a content word of the answer but allows small words', () => {
    expect(hintLeaks('Use approval here', 'approve', 'approval')).toBe(true);
    expect(hintLeaks("Use 'approval' here", 'approve', 'approval')).toBe(true);
    expect(hintLeaks('a, an or the?', 'to office', 'to the office')).toBe(false);
    expect(hintLeaks('approve is a verb', 'approve', 'approval')).toBe(false);
  });
});

describe('parseWriteCheck', () => {
  it('turns a sentence number and a quote into places in the text', () => {
    const { check, lost } = parseWriteCheck(answer({ marks: [mark({}), mark({ quote: 'to office', right: 'to the office', pattern: 'article' })] }), { text: TEXT });
    expect(check.marks.map((m) => cut(m.at))).toEqual(['go', 'to office']);
    expect(cut(check.marks[0].sentence)).toBe('Hi team, I go to office yesterday.');
    expect(lost).toBe(0);
  });

  it('drops what does not fit: bad number, unknown quote, overlap, brackets, no change', () => {
    const marks = [
      mark({ quote: 'I go' }),
      mark({}),
      mark({ sentence: 9 }),
      mark({ quote: 'walked' }),
      mark({ sentence: 2, quote: 'kẹt' }),
      mark({ quote: 'office', right: 'office' }),
    ];
    const { check, lost } = parseWriteCheck(answer({ marks }), { text: TEXT });
    expect(check.marks).toHaveLength(1);
    expect(lost).toBe(5);
    expect(tooManyLost(1, 5)).toBe(true);
    expect(tooManyLost(3, 1)).toBe(false);
    expect(tooManyLost(0, 1)).toBe(true);
    expect(tooManyLost(0, 0)).toBe(false);
  });

  it('drops a mark that would replace most of a long sentence', () => {
    const quote = 'I need approve from security e.g. from Lan before we ship it';
    expect(parseWriteCheck(answer({ marks: [mark({ sentence: 3, quote, right: 'We need a yes first' })] }), { text: TEXT })).toMatchObject({ check: { marks: [] }, lost: 1 });
  });

  it('swaps a hint that gives the answer away', () => {
    const { check } = parseWriteCheck(answer({ marks: [mark({ hint: 'Say went' })] }), { text: TEXT });
    expect(check.marks[0].hint).toBe(PLAIN_HINTS.verb_tense);
  });

  it('measures the place on the text when it has double spaces', () => {
    const t = 'I go  to office.';
    const { check } = parseWriteCheck(answer({ marks: [mark({ quote: 'go to office', right: 'went to the office' })] }), { text: t });
    expect(cut(check.marks[0].at, t)).toBe('go  to office');
  });

  it('answers only brackets that are in the text', () => {
    const { check } = parseWriteCheck(answer({ gaps: [{ vi: '[Bị kẹt]', en: 'stuck', example: 'I am stuck.' }, { vi: 'khác', en: 'other', example: '' }] }), { text: TEXT });
    expect(check.gaps).toHaveLength(1);
    expect(check.gaps[0]).toMatchObject({ vi: 'bị kẹt', en: 'stuck' });
  });

  it('matches accents typed on a Mac and leaves tags like [WIP] alone', () => {
    const t = '[WIP] I go home. It is [bị kẹt] now.'.normalize('NFD');
    const { check } = parseWriteCheck(answer({ gaps: [{ vi: 'bị kẹt', en: 'stuck', example: '' }], polish: [{ sentence: 1, better: '[WIP] I am going home.', why: '' }] }), { text: t });
    expect(check.gaps.map((g) => g.en)).toEqual(['stuck']);
    expect(check.polish).toHaveLength(1);
  });

  it('keeps a polish only for a clean sentence without marks', () => {
    const better = 'I need approval from security, e.g. from Lan, before we ship it, so it could be late.';
    const polish = [{ sentence: 3, better, why: '' }];
    expect(parseWriteCheck(answer({ polish }), { text: TEXT }).check.polish).toHaveLength(1);
    expect(parseWriteCheck(answer({ polish, marks: [mark({ sentence: 3, quote: 'approve', right: 'approval' })] }), { text: TEXT }).check.polish).toHaveLength(0);
    expect(parseWriteCheck(answer({ polish: [{ sentence: 2, better: 'The deploy is stuck.', why: '' }] }), { text: TEXT }).check.polish).toHaveLength(0);
  });

  it('keeps "good" only when it is really in the text, and rejects a bad shape', () => {
    expect(parseWriteCheck(answer({ good: 'before we ship it' }), { text: TEXT }).check.good).toBe('before we ship it');
    expect(parseWriteCheck(answer({ good: 'great work' }), { text: TEXT }).check.good).toBe('');
    expect(() => parseWriteCheck('nope', { text: TEXT })).toThrow(WriteShapeError);
    expect(() => parseWriteCheck('{}', { text: TEXT })).toThrow(WriteShapeError);
  });
});

describe('goals and facts', () => {
  const promptText = 'Your work is late. Facts: Planned for today, now Thursday; Old cache still works.';
  const text = 'The move is late. It will be done on Friday.';
  const req = { text, promptText, goals: ['Put the new date first.', 'Give the reason.'], prior: '' };
  it('joins goals by number, drops a question on a met goal and skips a goal without an answer', () => {
    const goals = [{ goal: 2, met: false, ask: 'Why is it late?' }, { goal: 1, met: true, ask: 'When?' }, { goal: 7, met: false, ask: 'x' }];
    expect(parseWriteCheck(answer({ goals }), req).check.goals).toEqual([
      { goal: 'Put the new date first.', met: true, ask: '' },
      { goal: 'Give the reason.', met: false, ask: 'Why is it late?' },
    ]);
    expect(parseWriteCheck(answer({}), req).check.goals).toEqual([]);
  });
  it('keeps a wrong fact only when both sides are real and differ', () => {
    const facts = (f: object[], over = {}) => parseWriteCheck(answer({ facts: f }), { ...req, ...over }).check.facts;
    expect(facts([{ quote: 'on Friday', task: 'now Thursday' }])).toEqual([{ quote: 'on Friday', task: 'now Thursday' }]);
    expect(facts([{ quote: 'on Sunday', task: 'now Thursday' }])).toEqual([]);
    expect(facts([{ quote: 'on Friday', task: 'due on Monday' }])).toEqual([]);
    expect(facts([{ quote: 'on Friday', task: 'now Thursday' }], { promptText: 'now Thursday' })).toEqual([]);
    expect(facts([{ quote: 'by Sunday', task: 'now Thursday' }], { prior: 'Done by Sunday.' })).toHaveLength(1);
  });
});

describe('polishKeepsVoice', () => {
  const mine = 'We can not ship it today because the test is still red.';
  it('allows a small change and stops a rewrite, a longer text or a machine phrase', () => {
    expect(polishKeepsVoice(mine, "We can't ship it today because the test is still red.")).toBe(true);
    expect(polishKeepsVoice(mine, 'Unfortunately, our release has been postponed owing to failing checks.')).toBe(false);
    expect(polishKeepsVoice(mine, `${mine} We will fix the test and try to ship it again tomorrow.`)).toBe(false);
    expect(polishKeepsVoice(mine, 'It is crucial that we can not ship it today because the test is red.')).toBe(false);
    expect(polishKeepsVoice(mine, mine)).toBe(false);
    expect(polishKeepsVoice('Is it ok?', 'Would it be ok for you if we moved it to tomorrow?')).toBe(false);
    expect(polishKeepsVoice('It is crucial that we can not ship it today because of the red test.', 'Sorry, no release now, checks keep failing.')).toBe(false);
  });
  it('lets a stock phrase go', () => {
    expect(polishKeepsVoice('Please do not hesitate to contact me if you have any questions.', 'Let me know if you have any questions.')).toBe(true);
  });
});

describe('smells', () => {
  const kinds = (t: string, casual = false) => findSmells(t, casual).map((s) => s.kind);
  it('finds machine words, phrases and patterns', () => {
    expect(kinds('Furthermore, this is crucial.')).toEqual(['word', 'word']);
    expect(kinds('I hope this message finds you well.')).toEqual(['phrase']);
    expect(kinds("This is not just a fix, it's a new start.")).toContain('not_but');
    expect(kinds('It is fast, safe, and simple. We plan, build, and ship.')).toEqual(['triples']);
    expect(kinds(`Done ${String.fromCharCode(0x2014)} finally`)).toEqual(['dash']);
  });
  it('leaves normal text alone', () => {
    expect(kinds("Hey, the build broke again. I'm looking at it, should be ok by 3pm. Can you wait, or do you need it now?", true)).toEqual([]);
    expect(kinds('I bought eggs, milk and bread.')).toEqual([]);
  });
  it('calls a chat message without short forms stiff', () => {
    const t = 'I am late. I will not join. It is a bad day.';
    expect(kinds(t, true)).toEqual(['stiff']);
    expect(kinds(t)).toEqual([]);
  });
  it('does not blame a suggestion for the words the learner used', () => {
    expect(newSmells('It is crucial.', "It's crucial.")).toEqual([]);
    expect(newSmells('It is big.', "It's crucial.")).toHaveLength(1);
  });
});

describe('request and prompt', () => {
  const base = { writingId: 'w-abc', kind: 'work', channel: 'slack', promptText: 'Say it is late', level: 'B2', text: TEXT };
  it('checks the id, kind and size, and keeps the text as it is', () => {
    expect(checkWriteRequest({ ...base, text: `  ${TEXT}` }).text).toBe(`  ${TEXT}`);
    expect(() => checkWriteRequest({ ...base, writingId: '../x' })).toThrow();
    expect(() => checkWriteRequest({ ...base, kind: 'poem' })).toThrow();
    expect(() => checkWriteRequest({ ...base, text: 'too short' })).toThrow(/6 words/);
    expect(() => checkWriteRequest({ ...base, text: 'word '.repeat(700) })).toThrow(/3000/);
  });
  it('numbers the sentences and names the channel', () => {
    const p = buildWriteCheckPrompt(checkWriteRequest(base));
    expect(p).toContain('2. The deploy is [bị kẹt] since Monday.');
    expect(p).toContain('a Slack message');
    expect(p).toContain('7. goals: an empty list.');
    expect(p).toContain('8. facts: an empty list.');
  });
  it('asks for goals, facts, the usual mistake and the whole text only when they are sent', () => {
    const p = buildWriteCheckPrompt(checkWriteRequest({ ...base, promptText: 'Late. Facts: now Thursday.', goals: ['Say when.', '', 5], prior: 'It is late.', watch: 'article' }));
    for (const part of ['Goal 1: Say when.', 'the opposite of a fact', 'often makes this mistake: article', 'It is late.']) expect(p).toContain(part);
    expect(p).not.toContain('Goal 2');
    expect(checkWriteRequest({ ...base, watch: 'other' }).watch).toBeUndefined();
    expect(checkWriteRequest({ ...base, watch: 'ignore the rules' }).watch).toBeUndefined();
  });
});

describe('sentence tails', () => {
  it('finds the ", ensuring..." ending and leaves normal -ing words alone', () => {
    expect(findSmells('We moved it to Friday, ensuring a smooth release.').map((x) => x.kind)).toEqual(['tail']);
    expect(findSmells('We are testing it now, and Lan is checking the logs.')).toEqual([]);
    expect(newSmells('We moved it to Friday.', 'We moved it to Friday, allowing more time.')).toHaveLength(1);
  });
});
