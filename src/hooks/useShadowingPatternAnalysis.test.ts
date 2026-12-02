import { describe, expect, it } from 'vitest';
import { resolveShadowingErrorMessage } from './useShadowingPatternAnalysis';

const fnError = (code: string, message: string) => Object.assign(new Error(message), { code });

describe('resolveShadowingErrorMessage', () => {
  it('treats a dropped request as offline, never showing the raw word', () => {
    expect(resolveShadowingErrorMessage(fnError('functions/unavailable', 'unavailable'))).toContain('offline');
    expect(resolveShadowingErrorMessage(fnError('functions/internal', 'internal'))).toContain('offline');
    expect(resolveShadowingErrorMessage(new TypeError('Load failed'))).toContain('offline');
  });
  it('keeps the timeout message', () => {
    expect(resolveShadowingErrorMessage(fnError('functions/deadline-exceeded', 'deadline-exceeded'))).toBe(
      'Analysis timed out, try again.',
    );
  });
  it('keeps a real server message', () => {
    expect(resolveShadowingErrorMessage(fnError('functions/internal', 'Sentence is too long.'))).toBe('Sentence is too long.');
  });
});
