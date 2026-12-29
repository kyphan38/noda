// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { useDictationHandlers } from './useDictationHandlers';
import { currentLessonStore, slowSentenceStore } from '@/lib/lesson-session';
import { SLOW_AFTER_MISSES, SLOW_FACTOR } from '@/lib/dictation-misses';
import { emptyRun } from '@/lib/dictation-run';
import { countDictationLine } from '@/lib/db/days';
import type { AppMode, Sentence } from '@/types';

vi.mock('@/lib/db/misses', () => ({ recordMiss: vi.fn() }));
vi.mock('@/lib/db/days', () => ({ countDictationLine: vi.fn() }));
vi.mock('@/lib/db/missed-words', () => ({ recordMissedWords: vi.fn() }));

const sentences: Sentence[] = [
  { id: 1, text: 'Hello world', start: 0.0, end: 2.0 },
  { id: 2, text: 'Good morning', start: 2.0, end: 4.0 },
];

function makeKeyEvent(key: string) {
  return {
    key,
    preventDefault: vi.fn(),
    stopPropagation: vi.fn(),
  } as unknown as React.KeyboardEvent<HTMLInputElement>;
}

function makeSetup(mode: AppMode = 'dictation') {
  currentLessonStore.set({ id: 'lesson-1', name: 'Test', youtube: false });
  slowSentenceStore.set(null);

  const media = {
    currentTime: 0.5,
    playbackRate: 1.0,
    paused: true,
    play: vi.fn(() => {
      media.paused = false;
      return Promise.resolve();
    }),
    pause: vi.fn(() => {
      media.paused = true;
    }),
  };

  const activeSentenceRef = { current: sentences[0] as Sentence | null };
  const appModeRef = { current: mode };
  const completedSentencesRef = { current: {} as Record<number, boolean> };
  const dictationInputsRef = { current: {} as Record<number, string> };
  const dictationReplayOnceRef = { current: null as { sentenceId: number; end: number } | null };
  const dictationRunRef = { current: emptyRun() };
  const isLoopDelayingRef = { current: false };
  const lastScrolledIndexRef = { current: 0 };
  const loopTimeoutRef = { current: null as ReturnType<typeof setTimeout> | null };
  const mediaRef = { current: media as unknown as HTMLMediaElement };
  const scrollContainerRef = { current: null as HTMLDivElement | null };
  const sentencePlayCountRef = { current: 1 };
  const userSeekTargetRef = { current: null as number | null };

  const setCompletedSentences = vi.fn((updater: React.SetStateAction<Record<number, boolean>>) => {
    completedSentencesRef.current =
      typeof updater === 'function' ? updater(completedSentencesRef.current) : updater;
  });
  const setDictationInputs = vi.fn((updater: React.SetStateAction<Record<number, string>>) => {
    dictationInputsRef.current =
      typeof updater === 'function' ? updater(dictationInputsRef.current) : updater;
  });
  const setCurrentTime = vi.fn();
  const setIsPlaying = vi.fn();

  const { result } = renderHook(() =>
    useDictationHandlers({
      activeSentenceRef,
      appModeRef,
      completedSentencesRef,
      dictationInputsRef,
      dictationReplayOnceRef,
      dictationRunRef,
      isLoopDelayingRef,
      lastScrolledIndexRef,
      loopTimeoutRef,
      mediaRef,
      scrollContainerRef,
      sentencePlayCountRef,
      setCompletedSentences,
      setCurrentTime,
      setDictationInputs,
      setIsPlaying,
      transcriptRef: { current: sentences },
      userSeekTargetRef,
    })
  );

  return {
    result,
    media,
    activeSentenceRef,
    completedSentencesRef,
    dictationInputsRef,
    dictationReplayOnceRef,
    dictationRunRef,
    sentencePlayCountRef,
    userSeekTargetRef,
    setCurrentTime,
    setIsPlaying,
  };
}

describe('useDictationHandlers', () => {
  afterEach(() => {
    cleanup();
    currentLessonStore.set(null);
    slowSentenceStore.set(null);
    vi.clearAllMocks();
  });

  it('completes a sentence on exact input and Enter advances to the next sentence', () => {
    const ctx = makeSetup();
    act(() => ctx.result.current.handleDictationChange(sentences[0], 'hello world'));
    expect(ctx.completedSentencesRef.current[1]).toBe(true);

    act(() => ctx.result.current.handleDictationKeyDown(makeKeyEvent('Enter'), sentences[0]));
    expect(ctx.activeSentenceRef.current?.id).toBe(2);
    expect(ctx.userSeekTargetRef.current).toBe(2);
    expect(ctx.dictationReplayOnceRef.current).toEqual({ sentenceId: 2, end: 4.0 });
    expect(ctx.media.currentTime).toBe(2.0);
    expect(ctx.sentencePlayCountRef.current).toBe(0);
    expect(ctx.media.play).toHaveBeenCalled();
  });

  it('Control replay resets sentencePlayCountRef and seeks to sentence start', () => {
    const ctx = makeSetup();
    ctx.sentencePlayCountRef.current = 2;
    ctx.media.currentTime = 1.2;

    act(() => ctx.result.current.handleDictationKeyDown(makeKeyEvent('Control'), sentences[0]));
    expect(ctx.sentencePlayCountRef.current).toBe(0);
    expect(ctx.media.currentTime).toBe(0.0);
    expect(ctx.dictationReplayOnceRef.current).toEqual({ sentenceId: 1, end: 2.0 });
    expect(ctx.activeSentenceRef.current?.id).toBe(1);
  });

  it('slows playback after SLOW_AFTER_MISSES and restores speed on Enter or Retry', () => {
    const ctx = makeSetup();
    // Wrong letters in a row are one miss: only a new try after deleting counts again.
    act(() => ctx.result.current.handleDictationChange(sentences[0], 'z'));
    act(() => ctx.result.current.handleDictationChange(sentences[0], 'zzzz'));
    expect(slowSentenceStore.get()).toBeNull();
    for (let i = 1; i < SLOW_AFTER_MISSES; i++) {
      act(() => ctx.result.current.handleDictationChange(sentences[0], ''));
      act(() => ctx.result.current.handleDictationChange(sentences[0], 'z'));
    }
    expect(slowSentenceStore.get()).toBe(1);
    expect(ctx.media.playbackRate).toBe(SLOW_FACTOR);

    // Retry resets slow mode back to 1.0
    act(() => ctx.result.current.handleDictationRetry(sentences[0]));
    expect(slowSentenceStore.get()).toBeNull();
    expect(ctx.media.playbackRate).toBe(1.0);
  });

  it('silent change (gaps auto-fill) does not count misses or trigger slow mode', () => {
    const ctx = makeSetup();
    act(() => ctx.result.current.handleDictationChange(sentences[0], 'zzzzz', { silent: true }));
    expect(slowSentenceStore.get()).toBeNull();
    expect(ctx.media.playbackRate).toBe(1.0);
  });

  it('keeps the first try of each line and counts it once', () => {
    const ctx = makeSetup();
    const { handleDictationChange: type, handleDictationKeyDown: key, handleDictationRetry: retry } = ctx.result.current;
    act(() => type(sentences[0], 'hello word'));
    act(() => type(sentences[0], 'hello wor'));
    act(() => key(makeKeyEvent('Tab'), sentences[0]));
    act(() => type(sentences[0], 'hello world'));
    const first = { n: 2, words: { world: 'word' }, done: true };
    expect(ctx.dictationRunRef.current.lines[1]).toEqual(first);
    expect(countDictationLine).toHaveBeenCalledWith(false, false);

    act(() => retry(sentences[0]));
    act(() => type(sentences[0], 'hello world'));
    expect(ctx.dictationRunRef.current.lines[1]).toEqual(first);
    expect(countDictationLine).toHaveBeenCalledTimes(1);

    act(() => type(sentences[1], 'good morning'));
    expect(countDictationLine).toHaveBeenLastCalledWith(false, true);
  });

  it('does not count lines of a lesson done again', () => {
    const ctx = makeSetup();
    ctx.dictationRunRef.current = { lines: {}, again: true };
    act(() => ctx.result.current.handleDictationChange(sentences[0], 'hello world'));
    expect(ctx.dictationRunRef.current.lines[1].done).toBe(true);
    expect(countDictationLine).not.toHaveBeenCalled();
  });

  it('retrying an inactive completed sentence activates and seeks to it', () => {
    const ctx = makeSetup();
    ctx.completedSentencesRef.current = { 1: true, 2: true };
    ctx.media.currentTime = 0.5;
    ctx.activeSentenceRef.current = sentences[0];

    act(() => ctx.result.current.handleDictationRetry(sentences[1]));
    expect(ctx.completedSentencesRef.current[2]).toBeUndefined();
    expect(ctx.activeSentenceRef.current?.id).toBe(2);
    expect(ctx.media.currentTime).toBe(2.0);
    expect(ctx.setCurrentTime).toHaveBeenCalledWith(2.0);
  });
});
