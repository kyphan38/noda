import { describe, expect, it } from 'vitest';
import type { SpeakingAttempt, SpeakingCheckItem } from '@/types';
import { fixNext, sentenceOfWord } from './speaking-feedback';

const sentences = ['I think it is a big deal.', 'Pick it up and go.', 'It is time to go home.'];

const attempt = (o: Partial<SpeakingAttempt> = {}): SpeakingAttempt => ({
  id: 'a',
  version: 1,
  segmentId: '1-3',
  sentenceIds: [1, 2, 3],
  referenceText: sentences.join(' '),
  score: 80,
  band: 'good',
  parts: { words: 1, sounds: null, delivery: 1, pace: 1 },
  wordIssues: [],
  checks: [],
  criteria: { clarity: 5, stress: 4, intonation: 4 },
  delivery: [],
  fixes: [],
  learnerSeconds: 10,
  referenceSeconds: 10,
  model: 'm',
  createdAt: 1,
  ...o,
});
const wrong = (index: number) => ({ index, kind: 'mispronounced' as const, heard: 'x', tip: `tip ${index}` });
const check = (o: Partial<SpeakingCheckItem>): SpeakingCheckItem => ({
  id: 0, result: 'no', type: 'linking', text: 'pick it up', sounds: 'pi-ki-tup', via: '', why: 'Link it.', sentence: 1, ...o,
});
const texts = (a: SpeakingAttempt) => fixNext(a, sentences).map((f) => f.text);

describe('fixNext', () => {
  it('two wrong words, then one line for how it sounds', () => {
    const a = attempt({ wordIssues: [wrong(1), wrong(5), wrong(6)], checks: [check({})] });
    expect(fixNext(a, sentences)).toEqual([
      { text: 'think', heard: 'x', why: 'tip 1', sentence: 0 },
      { text: 'big', heard: 'x', why: 'tip 5', sentence: 0 },
      { text: 'pick it up', heard: '', why: 'Link it.', sentence: 1 },
    ]);
  });

  it('a third wrong word when nothing else went wrong', () => {
    expect(texts(attempt({ wordIssues: [wrong(1), wrong(5), wrong(6)] }))).toEqual(['think', 'big', 'deal.']);
  });

  it('weak stress first, then missed sounds, then smaller things', () => {
    const a = attempt({
      criteria: { clarity: 5, stress: 2, intonation: 4 },
      delivery: [
        { aspect: 'intonation', text: 'go home', why: 'Fall.' },
        { aspect: 'stress', text: 'big deal', why: 'Make BIG strong.' },
      ],
      checks: [check({ id: 0, result: 'partly', text: 'time to' }), check({ id: 1 }), check({ id: 2, result: 'yes', text: 'it is' })],
    });
    expect(texts(a)).toEqual(['big deal', 'pick it up', 'go home']);
  });

  it('never lists a missing word, or a sound only about words already wrong', () => {
    const a = attempt({
      wordIssues: [{ index: 7, kind: 'missing', heard: '', tip: '' }, wrong(8)],
      checks: [check({ text: 'pick it' })],
    });
    expect(texts(a)).toEqual(['it']);
  });

  it('an attempt saved before checks had a tip uses the fixes of the model', () => {
    const a = attempt({
      checks: [check({ why: undefined, sentence: undefined })],
      fixes: [{ text: 'pick it up', why: 'Slide.' }, { text: 'it is', why: 'Link.' }],
    });
    expect(fixNext(a, sentences)).toEqual([
      { text: 'pick it up', heard: '', why: 'Slide.', sentence: 1 },
      // In two sentences: no one sentence to play.
      { text: 'it is', heard: '', why: 'Link.', sentence: null },
    ]);
  });

  it('a sound with no tip does not hide the other notes', () => {
    const a = attempt({
      checks: [check({ why: '' })],
      delivery: [{ aspect: 'stress', text: 'big deal', why: 'Make BIG strong.' }],
      fixes: [{ text: 'big deal', why: 'Same place.' }, { text: 'go home', why: 'Fall.' }],
    });
    expect(fixNext(a, sentences).map((f) => f.why)).toEqual(['Make BIG strong.', 'Fall.']);
  });

  it('says nothing when the text was not read', () => {
    const words = sentences.join(' ').split(' ');
    const a = attempt({ wordIssues: words.map((_, index) => ({ index, kind: 'missing' as const, heard: '', tip: '' })), checks: [check({})] });
    expect(fixNext(a, sentences)).toEqual([]);
  });
});

it('sentenceOfWord finds the sentence of a word', () => {
  expect([0, 6, 7, 11, 12, 17, 18].map((i) => sentenceOfWord(i, sentences))).toEqual([0, 0, 1, 1, 2, 2, null]);
});
