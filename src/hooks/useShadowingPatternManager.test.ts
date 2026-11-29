// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { Sentence, ShadowingPatternAnalysis } from '@/types';

const getCacheMock = vi.fn();
const requestAnalysisMock = vi.fn();
let storedAutoAnalyze = false;

vi.mock('@/lib/db', () => ({
  getShadowingAnalysisFirestore: (...args: unknown[]) => getCacheMock(...args),
}));

vi.mock('@/lib/shadowingAnalysis', () => ({
  requestShadowingAnalysis: (...args: unknown[]) => requestAnalysisMock(...args),
}));

vi.mock('@/lib/shadowingAutoAnalyze', () => ({
  readAutoAnalyze: () => storedAutoAnalyze,
  writeAutoAnalyze: (on: boolean) => {
    storedAutoAnalyze = on;
  },
}));

const { useShadowingPatternManager } = await import('./useShadowingPatternManager');

const validAnalysis: ShadowingPatternAnalysis = {
  chunks: [
    {
      tokens: [{ w: 'hello', display: 'HELlo', level: 'strong' }],
      tone: 'fall',
      toneStrength: 'strong',
    },
  ],
  notes: [],
};

const transcript: Sentence[] = [
  { id: 1, text: 'Hello', start: 0, end: 1 },
  { id: 2, text: 'World', start: 1, end: 2 },
  { id: 3, text: 'Again', start: 2, end: 3 },
];

const mediaSource = { mediaStoragePath: 'users/u1/media/clip.mp3' };

describe('useShadowingPatternManager', () => {
  beforeEach(() => {
    getCacheMock.mockReset();
    requestAnalysisMock.mockReset();
    storedAutoAnalyze = false;
  });

  afterEach(cleanup);

  it('shows cached analysis immediately on show() without calling Gemini', async () => {
    getCacheMock.mockResolvedValue({ analysis: validAnalysis });
    const { result } = renderHook(() => useShadowingPatternManager('l1', mediaSource, transcript));

    act(() => result.current.show(transcript[0], { follow: true }));

    await waitFor(() => {
      expect(result.current.getEntry(1).status).toBe('ready');
    });
    expect(requestAnalysisMock).not.toHaveBeenCalled();
  });

  it('leaves cache miss in idle state until analyze() is explicitly called', async () => {
    getCacheMock.mockResolvedValue(null);
    requestAnalysisMock.mockResolvedValue({ analysis: validAnalysis });

    const { result } = renderHook(() => useShadowingPatternManager('l1', mediaSource, transcript));
    act(() => result.current.open(transcript[0]));
    act(() => result.current.show(transcript[0], { follow: true }));

    await waitFor(() => {
      expect(result.current.getEntry(1).status).toBe('idle');
    });

    act(() => result.current.analyze(transcript[0]));
    await waitFor(() => {
      expect(result.current.getEntry(1).status).toBe('ready');
    });
    expect(requestAnalysisMock).toHaveBeenCalled();
  });

  it('resets state and ignores late responses after switching lessons', async () => {
    let resolveLate!: (val: { analysis: ShadowingPatternAnalysis }) => void;
    requestAnalysisMock.mockImplementation(
      () => new Promise((resolve) => { resolveLate = resolve; })
    );
    getCacheMock.mockResolvedValue(null);

    const { result, rerender } = renderHook(
      ({ lessonId }) => useShadowingPatternManager(lessonId, mediaSource, transcript),
      { initialProps: { lessonId: 'lesson-A' } }
    );

    act(() => result.current.open(transcript[0]));
    act(() => result.current.analyze(transcript[0]));
    expect(result.current.getEntry(1).status).toBe('loading');

    // Switch lesson before lesson-A finishes
    rerender({ lessonId: 'lesson-B' });
    expect(result.current.isPanelOpen).toBe(false);
    expect(result.current.getEntry(1).status).toBe('idle');

    // Late response from lesson-A arrives -> must be ignored
    await act(async () => {
      resolveLate({ analysis: validAnalysis });
    });
    expect(result.current.getEntry(1).status).toBe('idle');
  });

  it('auto-analyze stops after 2 consecutive failures and restarts when toggled again', async () => {
    getCacheMock.mockResolvedValue(null);
    requestAnalysisMock.mockRejectedValue(new Error('network down'));

    const { result } = renderHook(() => useShadowingPatternManager('l1', mediaSource, transcript));

    act(() => {
      result.current.open(transcript[0]);
      result.current.setAutoAnalyze(true);
    });

    await waitFor(() => {
      expect(result.current.autoStopped).toBe(true);
    });

    // Clicking Auto again clears autoStopped
    requestAnalysisMock.mockResolvedValue({ analysis: validAnalysis });
    act(() => result.current.setAutoAnalyze(true));
    expect(result.current.autoStopped).toBe(false);
  });
});
