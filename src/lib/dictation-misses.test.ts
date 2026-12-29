import { describe, expect, it } from 'vitest';
import { newMiss, topMisses, wordAtLetter, wrongAttempt, type MissDoc } from './dictation-misses';
import { alignDictationInput } from './utils';

/** Types `text` one letter at a time; returns the words missed, in order. */
function typeAll(target: string, text: string): string[] {
  const missed: string[] = [];
  let prev = '';
  for (const ch of text) {
    const next = alignDictationInput(prev + ch, target);
    const word = newMiss(prev, next, target);
    if (word) missed.push(word);
    prev = next;
  }
  return missed;
}

describe('newMiss', () => {
  const target = 'hello world';
  it('names the word where a mistake starts', () => {
    expect(newMiss('', 'h', target)).toBeNull();
    expect(newMiss('h', 'hx', target)).toBe('hello');
    expect(newMiss('he', 'hexxo w', target)).toBe('hello');
    expect(newMiss('hello ', 'hello x', target)).toBe('world');
  });
  it('counts nothing until the mistake is fixed, then counts a new one', () => {
    expect(newMiss('hx', 'hxllo world', target)).toBeNull();
    expect(newMiss('h', 'hz', target)).toBe('hello');
  });
  it('counts nothing for deleting or for the same length', () => {
    expect(newMiss('hexl', 'hex', target)).toBeNull();
    expect(newMiss('hex', 'hel', target)).toBeNull();
  });
  it('a letter or a word left out is one miss, on its own word', () => {
    expect(typeAll('they were supposed to receive it today', 'they were suposed to receive it today')).toEqual(['supposed']);
    expect(typeAll('i want to go to the store with you', 'i want to go the store with you')).toEqual(['to']);
  });
});

describe('wrongAttempt', () => {
  it('gives the wrong word and what was typed in its place', () => {
    expect(wrongAttempt('i want ro', 'i want to go')).toEqual({ word: 'to', typed: 'ro' });
    expect(wrongAttempt('i want ro go', 'i want to go')).toEqual({ word: 'to', typed: 'ro' });
    expect(wrongAttempt('i want t', 'i want to go')).toBeNull();
  });
});

describe('topMisses', () => {
  const docs: MissDoc[] = [
    { lessonId: 'a', lessonName: 'A', items: { '1': { n: 3, text: 'one', start: 0, end: 1, at: 10 }, '2': { n: 5, text: 'two', start: 1, end: 2, at: 5 } } },
    { lessonId: 'b', lessonName: 'B', items: { '7': { n: 3, text: 'seven', start: 0, end: 1, at: 20 }, '8': { n: 0, text: 'x', start: 0, end: 1, at: 1 } } },
  ];
  it('sorts by misses, then the latest', () => {
    expect(topMisses(docs, null, 10).map((r) => `${r.lessonId}${r.sentenceId}`)).toEqual(['a2', 'b7', 'a1']);
  });
  it('leaves out lessons not live and caps the list', () => {
    expect(topMisses(docs, new Set(['a']), 1).map((r) => r.sentenceId)).toEqual([2]);
  });
});

describe('wordAtLetter', () => {
  const t = 'the cat sat';
  it('finds the word of a letter', () => {
    expect(wordAtLetter(t, 0)).toBe('the');
    expect(wordAtLetter(t, 3)).toBe('cat');
    expect(wordAtLetter(t, 8)).toBe('sat');
    expect(wordAtLetter(t, 9)).toBeNull();
  });
});
