import { describe, expect, it } from 'vitest';
import type { DictationRun } from './dictation-run';
import { dictationResult, mainSounds, MAX_HARD_WORDS, MAX_MAIN_SOUNDS } from './lesson-results';
import type { Sentence, ShadowingNote } from '@/types';

const line = (id: number, text: string): Sentence => ({ id, start: id, end: id + 1, text });
const note = (text: string, sounds: string, type: ShadowingNote['type'] = 'reduction'): ShadowingNote => ({ type, text, sounds, ipa: '', why: 'x' });

describe('dictationResult', () => {
  const transcript = [line(1, 'We were supposed to go.'), line(2, "I don't know."), line(3, 'Go to work!')];

  it('counts first tries, and marks the letter that went wrong', () => {
    const run: DictationRun = {
      lines: { 1: { n: 1, words: { supposed: 'supo' }, done: true }, 2: { n: 1, words: { dont: 'dom' }, done: true }, 3: { n: 0, words: {}, done: true } },
    };
    const r = dictationResult(run, transcript);
    expect([r.clean, r.lines]).toEqual([1, 3]);
    expect(r.words).toEqual([
      { before: 'sup', letter: 'p', after: 'osed', hint: false, sentenceId: 1, line: 1 },
      { before: 'do', letter: 'n', after: "'t", hint: false, sentenceId: 2, line: 2 },
    ]);
  });

  it('shows a hint without a letter, and a word of two lines once', () => {
    const run: DictationRun = { lines: { 1: { n: 1, words: { to: '' }, done: true }, 3: { n: 1, words: { to: 'x' }, done: true } } };
    expect(dictationResult(run, transcript).words).toEqual([{ before: 'to', letter: '', after: '', hint: true, sentenceId: 1, line: 1 }]);
  });

  it('marks the first missing letter of a word cut short', () => {
    const run: DictationRun = { lines: { 1: { n: 1, words: { supposed: 'sup' }, done: true } } };
    expect(dictationResult(run, transcript).words[0]).toMatchObject({ before: 'sup', letter: 'p', after: 'osed' });
  });

  it('leaves out lines that are not done or have no known first try', () => {
    const run: DictationRun = { lines: { 1: { n: 2, words: { we: 'e' } }, 2: { n: 0, words: {}, done: true, old: true } } };
    expect(dictationResult(run, transcript)).toEqual({ lines: 0, clean: 0, words: [] });
  });

  it('keeps the words missed in most lines when there are too many', () => {
    const letters = [...'abcdefghij'];
    const many = letters.map((w, i) => line(i + 1, `${w} last`));
    const run: DictationRun = {
      lines: Object.fromEntries(many.map((s, i) => [s.id, { n: 1, words: { [letters[i]]: '', ...(i > 7 ? { last: '' } : {}) }, done: true as const }])),
    };
    const { words } = dictationResult(run, many);
    expect(words).toHaveLength(MAX_HARD_WORDS);
    expect(words.map((w) => w.before)).toContain('last');
  });
});

describe('mainSounds', () => {
  const transcript = Array.from({ length: 6 }, (_, i) => line(i + 1, `line ${i + 1}`));
  const doc = (id: number, notes: ShadowingNote[], sourceText = `line ${id}`) => ({ sentenceId: id, sourceText, notes });

  it('takes repeated sounds first, then one from each line', () => {
    const docs = [
      doc(1, [note('a1', 's'), note('b1', 's'), note('c1', 's'), note('want to', 'WAH-nuh')]),
      doc(2, [note('a2', 's')]),
      doc(3, [note('a3', 's'), note('Want to', 'wah-nuh')]),
      doc(4, [note('a4', 's')]),
      doc(5, [note('a5', 's')]),
    ];
    const got = mainSounds(docs, transcript);
    expect(got).toHaveLength(MAX_MAIN_SOUNDS);
    expect(got.map((s) => s.text)).toEqual(['want to', 'a1', 'a2', 'a3', 'a4']);
    expect(got.map((s) => s.line)).toEqual([1, 1, 2, 3, 4]);
  });

  it('leaves out known sounds, so the next ones fit', () => {
    const docs = [doc(1, [note('to work', 'tuh-WERK'), note('want to', 'WAH-nuh')])];
    expect(mainSounds(docs, transcript, { 'weak:to': 0 }).map((s) => s.text)).toEqual(['want to']);
  });

  it('skips rhythm, notes without a sound, and notes made for another text', () => {
    const docs = [doc(1, [note('', '', 'rhythm'), note('x', '')]), doc(2, [note('y', 's')], 'old text')];
    expect(mainSounds(docs, transcript)).toEqual([]);
  });
});
