import { describe, expect, it } from 'vitest';
import { enterAction } from './enter-key';

describe('enterAction', () => {
  it('goes to the next line in Shadowing and Listen when they stop after each line', () => {
    expect(enterAction('shadowing', true, true, false)).toBe('next');
    expect(enterAction('listen', true, true, false)).toBe('next');
  });

  it('goes to the next line in Dictation when the active line is done', () => {
    expect(enterAction('dictation', true, true, true)).toBe('next');
  });

  it('returns to the input when the active Dictation line is not done', () => {
    expect(enterAction('dictation', true, true, false)).toBe('dictation-focus');
  });

  it('does nothing while the sound plays on, or without an active line', () => {
    expect(enterAction('listen', false, true, true)).toBeNull();
    expect(enterAction('shadowing', false, true, true)).toBeNull();
    expect(enterAction('dictation', true, false, false)).toBeNull();
  });
});
