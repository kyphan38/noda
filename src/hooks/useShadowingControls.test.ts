// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { useShadowingControls } from './useShadowingControls';
import type { RepeatCount, Sentence } from '@/types';

const sentences: Sentence[] = [
  { id: 1, text: 'Line one', start: 0.0, end: 2.0 },
  { id: 2, text: 'Line two', start: 2.0, end: 4.0 },
  { id: 3, text: 'Line three', start: 4.0, end: 6.0 },
];

function makeSetup(initialTime = 0, active: Sentence | null = null) {
  const media = {
    currentTime: initialTime,
    paused: true,
    play: vi.fn(() => {
      media.paused = false;
      return Promise.resolve();
    }),
    pause: vi.fn(() => {
      media.paused = true;
    }),
  };
  const mediaRef = { current: media as unknown as HTMLMediaElement };
  const transcriptRef = { current: sentences };
  const activeSentenceRef = { current: active };
  const shadowingCompletedRef = { current: {} as Record<number, boolean> };
  const setShadowingCompleted = vi.fn((updater: React.SetStateAction<Record<number, boolean>>) => {
    shadowingCompletedRef.current =
      typeof updater === 'function' ? updater(shadowingCompletedRef.current) : updater;
  });
  const userSeekTargetRef = { current: null as number | null };
  const setCurrentTime = vi.fn();
  const setIsPlaying = vi.fn();
  const loopTimeoutRef = { current: null as ReturnType<typeof setTimeout> | null };
  const isLoopDelayingRef = { current: false };
  const sentencePlayCountRef = { current: 2 };
  const lastScrolledIndexRef = { current: 0 };
  const changeRepeatCount = vi.fn();

  const { result } = renderHook(() =>
    useShadowingControls({
      repeatCount: 1 as RepeatCount,
      changeRepeatCount,
      mediaRef,
      transcriptRef,
      activeSentenceRef,
      shadowingCompletedRef,
      setShadowingCompleted,
      userSeekTargetRef,
      setCurrentTime,
      setIsPlaying,
      loopTimeoutRef,
      isLoopDelayingRef,
      sentencePlayCountRef,
      lastScrolledIndexRef,
    })
  );

  return {
    result,
    media,
    activeSentenceRef,
    shadowingCompletedRef,
    userSeekTargetRef,
    setCurrentTime,
    setIsPlaying,
    loopTimeoutRef,
    isLoopDelayingRef,
    sentencePlayCountRef,
    lastScrolledIndexRef,
  };
}

describe('useShadowingControls', () => {
  afterEach(cleanup);

  it('advances from paused state when activeSentenceRef is null by resolving currentTime', () => {
    const ctx = makeSetup(0.4, null);
    act(() => ctx.result.current.handleShadowingNext());

    expect(ctx.shadowingCompletedRef.current[1]).toBe(true);
    expect(ctx.activeSentenceRef.current?.id).toBe(2);
    expect(ctx.userSeekTargetRef.current).toBe(2);
    expect(ctx.media.currentTime).toBe(2.0);
    expect(ctx.setCurrentTime).toHaveBeenCalledWith(2.0);
    expect(ctx.sentencePlayCountRef.current).toBe(0);
    expect(ctx.lastScrolledIndexRef.current).toBe(-1);
    expect(ctx.media.play).toHaveBeenCalled();
  });

  it('double-tap Enter advances 1 -> 2 -> 3 without getting stuck on line 2', () => {
    const ctx = makeSetup(0.5, sentences[0]);
    act(() => {
      ctx.result.current.handleShadowingNext();
      ctx.result.current.handleShadowingNext();
    });

    expect(ctx.shadowingCompletedRef.current).toEqual({ 1: true, 2: true });
    expect(ctx.activeSentenceRef.current?.id).toBe(3);
    expect(ctx.media.currentTime).toBe(4.0);
  });

  it('clears pending repeat timeout when advancing', () => {
    vi.useFakeTimers();
    const ctx = makeSetup(1.9, sentences[0]);
    const spy = vi.fn();
    ctx.loopTimeoutRef.current = setTimeout(spy, 750) as unknown as NodeJS.Timeout;
    ctx.isLoopDelayingRef.current = true;

    act(() => ctx.result.current.handleShadowingNext());
    vi.advanceTimersByTime(1000);

    expect(spy).not.toHaveBeenCalled();
    expect(ctx.loopTimeoutRef.current).toBeNull();
    expect(ctx.isLoopDelayingRef.current).toBe(false);
    vi.useRealTimers();
  });

  it('marks the last sentence done, parks past its end, and pauses so done icon shows', () => {
    const ctx = makeSetup(5.5, sentences[2]);
    act(() => ctx.result.current.handleShadowingNext());

    expect(ctx.shadowingCompletedRef.current[3]).toBe(true);
    expect(ctx.activeSentenceRef.current).toBeNull();
    expect(ctx.userSeekTargetRef.current).toBeNull();
    expect(ctx.media.currentTime).toBeCloseTo(6.03, 2);
    expect(ctx.setCurrentTime).toHaveBeenCalledWith(6.05);
    expect(ctx.media.pause).toHaveBeenCalled();
    expect(ctx.setIsPlaying).toHaveBeenCalledWith(false);
  });
});
