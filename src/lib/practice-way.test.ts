import { expect, it } from 'vitest';
import { isLineByLine, practiceWayStore, toWay } from './practice-way';

it('starts each tab in its own way and ignores a way of another tab', () => {
  expect(toWay('listen', null)).toBe('full');
  expect(toWay('shadowing', null)).toBe('lines');
  expect(toWay('dictation', null)).toBe('sentence');
  expect(toWay('listen', 'pauses')).toBe('full');
  expect(toWay('shadowing', 'pauses')).toBe('pauses');
});

it('keeps one choice per tab', () => {
  practiceWayStore.set('listen', 'lines');
  practiceWayStore.set('shadowing', 'full');
  expect(practiceWayStore.get('listen')).toBe('lines');
  expect(practiceWayStore.get('shadowing')).toBe('full');
  practiceWayStore.set('listen', 'full');
  expect(practiceWayStore.get('shadowing')).toBe('full');
});

it('knows which ways wait after a line', () => {
  expect((['full', 'lines', 'pauses', 'sentence', 'gaps', 'paragraph'] as const).filter(isLineByLine)).toEqual(['lines', 'sentence', 'gaps']);
});
