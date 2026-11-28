import { describe, expect, it } from 'vitest';
import { enterAction } from './enter-key';

describe('enterAction', () => {
  it('goes to the next line in Shadowing', () => {
    expect(enterAction('shadowing', true, false)).toBe('shadowing-next');
  });

  it('goes to the next line in Dictation when the active line is done', () => {
    expect(enterAction('dictation', true, true)).toBe('dictation-next');
  });

  it('returns to the input when the active Dictation line is not done', () => {
    expect(enterAction('dictation', true, false)).toBe('dictation-focus');
  });

  it('does nothing in Listen or without an active line', () => {
    expect(enterAction('listen', true, true)).toBeNull();
    expect(enterAction('dictation', false, false)).toBeNull();
  });
});
