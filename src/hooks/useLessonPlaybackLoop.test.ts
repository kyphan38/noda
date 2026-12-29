// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { useLessonPlaybackLoop } from './useLessonPlaybackLoop';
import { playRange, playRangeStore, stopPlayback } from '@/lib/lesson-session';
import { linePauseMs } from '@/lib/line-pause';
import { practiceWayStore } from '@/lib/practice-way';
import { REPEAT_PAUSE_MS, SEEK_GUARD_TIMEOUT_MS } from '@/constants';
import type { AppMode, LoopMode, RepeatCount, Sentence } from '@/types';

interface FakeMedia {
  currentTime: number;
  paused: boolean;
  seeking: boolean;
  play: ReturnType<typeof vi.fn>;
  pause: ReturnType<typeof vi.fn>;
}

function makeMedia(initialTime = 0): FakeMedia {
  const m: FakeMedia = {
    currentTime: initialTime,
    paused: false,
    seeking: false,
    play: vi.fn(() => {
      m.paused = false;
      return Promise.resolve();
    }),
    pause: vi.fn(() => {
      m.paused = true;
    }),
  };
  return m;
}

const backToBack: Sentence[] = [
  { id: 1, text: 'First sentence here', start: 0.0, end: 2.0 },
  { id: 2, text: 'Second sentence here', start: 2.0, end: 4.0 },
  { id: 3, text: 'Third sentence here', start: 4.0, end: 6.0 },
];

describe('useLessonPlaybackLoop (real hook)', () => {
  let rafQueue: Array<FrameRequestCallback> = [];
  let nextRafId = 1;

  beforeEach(() => {
    vi.useFakeTimers();
    rafQueue = [];
    nextRafId = 1;
    playRangeStore.set(null);
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      rafQueue.push(cb);
      return nextRafId++;
    });
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
  });

  afterEach(() => {
    cleanup();
    playRangeStore.set(null);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function stepFrame() {
    const callbacks = rafQueue.splice(0, rafQueue.length);
    for (const cb of callbacks) cb(performance.now());
  }

  function setup(mode: AppMode, opts?: { initialTime?: number; repeatCount?: RepeatCount; userSeekTarget?: number | null }) {
    const media = makeMedia(opts?.initialTime ?? 0);
    const reportPlaybackTime = vi.fn();
    const audioRef = { current: media as unknown as HTMLMediaElement };
    const loopTimeoutRef = { current: null as ReturnType<typeof setTimeout> | null };
    const isLoopDelayingRef = { current: false };
    const loopModeRef = { current: 'none' as LoopMode };
    const appModeRef = { current: mode };
    const completedSentencesRef = { current: {} as Record<number, boolean> };
    const activeSentenceRef = { current: null as Sentence | null };
    const replayOnceRef = { current: null as { sentenceId: number; end: number } | null };
    const repeatCountRef = { current: (opts?.repeatCount ?? 1) as RepeatCount };
    const sentencePlayCountRef = { current: 0 };
    const userSeekTargetRef = { current: opts?.userSeekTarget ?? null };

    const hook = renderHook(
      ({ isPlaying }) =>
        useLessonPlaybackLoop(
          isPlaying,
          backToBack,
          reportPlaybackTime,
          audioRef,
          loopTimeoutRef,
          isLoopDelayingRef,
          loopModeRef,
          appModeRef,
          completedSentencesRef,
          activeSentenceRef,
          replayOnceRef,
          repeatCountRef,
          sentencePlayCountRef,
          userSeekTargetRef
        ),
      { initialProps: { isPlaying: true } }
    );

    return {
      hook,
      media,
      reportPlaybackTime,
      loopTimeoutRef,
      isLoopDelayingRef,
      activeSentenceRef,
      replayOnceRef,
      repeatCountRef,
      sentencePlayCountRef,
      userSeekTargetRef,
    };
  }

  it('Shadowing: keeps userSeekTargetRef when keyframe seek undershoots slightly and does not snap back to previous line', () => {
    // User jumped to sentence 2 (start=2.0), but media landed at 1.80 (inside sentence 1).
    const ctx = setup('shadowing', { initialTime: 1.8, userSeekTarget: 2 });

    // Frame 1: rawTime=1.80 settles to 2.0, sentence 2 becomes active, target NOT cleared yet.
    act(() => stepFrame());
    expect(ctx.activeSentenceRef.current?.id).toBe(2);
    expect(ctx.userSeekTargetRef.current).toBe(2);
    expect(ctx.media.paused).toBe(false);

    // Frame 2: rawTime=1.97 (at sentence 1's end - 0.03!). Must still stay on sentence 2 and NOT pause!
    ctx.media.currentTime = 1.97;
    act(() => stepFrame());
    expect(ctx.activeSentenceRef.current?.id).toBe(2);
    expect(ctx.userSeekTargetRef.current).toBe(2);
    expect(ctx.media.paused).toBe(false);

    // Frame 3: rawTime=2.05 (actually inside sentence 2). Target now clears cleanly.
    ctx.media.currentTime = 2.05;
    act(() => stepFrame());
    expect(ctx.activeSentenceRef.current?.id).toBe(2);
    expect(ctx.userSeekTargetRef.current).toBeNull();
    expect(ctx.media.paused).toBe(false);
  });

  it('Shadowing: auto-pauses at sentence end without leaking into next sentence', () => {
    const ctx = setup('shadowing', { initialTime: 0.5 });
    act(() => stepFrame());
    expect(ctx.activeSentenceRef.current?.id).toBe(1);

    ctx.media.currentTime = 1.98;
    act(() => stepFrame());
    expect(ctx.media.pause).toHaveBeenCalledTimes(1);
    expect(ctx.media.paused).toBe(true);
    expect(ctx.media.currentTime).toBeCloseTo(1.97, 2);
  });

  it('Shadowing: repeat=2 replays once after REPEAT_PAUSE_MS, then pauses at sentence end', () => {
    const ctx = setup('shadowing', { initialTime: 0.5, repeatCount: 2 });
    act(() => stepFrame());

    // First pass reaches end -> schedules repeat.
    ctx.media.currentTime = 1.98;
    act(() => stepFrame());
    expect(ctx.media.paused).toBe(true);
    expect(ctx.isLoopDelayingRef.current).toBe(true);

    // After REPEAT_PAUSE_MS, rewinds to sentence 1 start and plays.
    act(() => {
      vi.advanceTimersByTime(REPEAT_PAUSE_MS);
    });
    expect(ctx.sentencePlayCountRef.current).toBe(1);
    expect(ctx.media.currentTime).toBe(0);
    expect(ctx.media.paused).toBe(false);

    // Second pass reaches end -> stops (no third repeat).
    ctx.media.currentTime = 1.98;
    act(() => stepFrame());
    expect(ctx.media.paused).toBe(true);
    expect(ctx.sentencePlayCountRef.current).toBe(0);
    expect(ctx.isLoopDelayingRef.current).toBe(false);
  });

  it('Dictation: replayOnce stops cleanly at sentence end and clears replayOnceRef', () => {
    const ctx = setup('dictation', { initialTime: 2.0, userSeekTarget: 2 });
    ctx.replayOnceRef.current = { sentenceId: 2, end: 4.0 };

    act(() => stepFrame());
    expect(ctx.activeSentenceRef.current?.id).toBe(2);

    ctx.media.currentTime = 3.98;
    act(() => stepFrame());
    expect(ctx.media.paused).toBe(true);
    expect(ctx.replayOnceRef.current).toBeNull();
    expect(ctx.media.currentTime).toBeCloseTo(3.95, 2);
  });

  it('seek guard holds off stale pre-seek frames and releases after SEEK_GUARD_TIMEOUT_MS', () => {
    // Target is sentence 3 (start=4.0), media still reports 0.2 (pre-seek lag).
    const ctx = setup('shadowing', { initialTime: 0.2, userSeekTarget: 3 });

    act(() => stepFrame());
    expect(ctx.reportPlaybackTime).not.toHaveBeenCalled();
    expect(ctx.activeSentenceRef.current).toBeNull();

    // After timeout, guard releases so loop cannot wedge forever.
    vi.advanceTimersByTime(SEEK_GUARD_TIMEOUT_MS + 50);
    act(() => stepFrame());
    expect(ctx.reportPlaybackTime).toHaveBeenCalled();
    expect(ctx.activeSentenceRef.current?.id).toBe(1);
  });

  it('playRangeStore plays a multi-sentence stretch and pauses at range end', () => {
    const ctx = setup('dictation', { initialTime: 0.0 });
    act(() => {
      playRange(0.0, 4.0);
    });
    expect(playRangeStore.get()).toEqual({ start: 0.0, end: 4.0 });

    // Crossing sentence 1 -> 2 boundary must NOT pause.
    ctx.media.currentTime = 2.5;
    act(() => stepFrame());
    expect(ctx.media.paused).toBe(false);

    // Reaching range end pauses and clears playRangeStore.
    ctx.media.currentTime = 3.98;
    act(() => stepFrame());
    expect(ctx.media.paused).toBe(true);
    expect(playRangeStore.get()).toBeNull();
  });

  it('stopPlayback stops a stretch and puts the lesson back', () => {
    const ctx = setup('shadowing', { initialTime: 1 });
    act(() => playRange(2, 6));
    expect(ctx.media.currentTime).toBe(2);
    act(() => stopPlayback(1));
    expect(ctx.media.paused).toBe(true);
    expect(playRangeStore.get()).toBeNull();
    expect(ctx.media.currentTime).toBe(1);
    expect(ctx.reportPlaybackTime).toHaveBeenLastCalledWith(1, true);
  });

  it('stopPlayback also drops a line waiting to repeat', () => {
    practiceWayStore.set('shadowing', 'full');
    const ctx = setup('shadowing', { initialTime: 1, repeatCount: 3 });
    stepFrame();
    ctx.media.currentTime = 1.98;
    stepFrame();
    expect(ctx.media.paused).toBe(true);
    act(() => stopPlayback());
    ctx.media.play.mockClear();
    vi.advanceTimersByTime(REPEAT_PAUSE_MS * 5);
    expect(ctx.media.play).not.toHaveBeenCalled();
    practiceWayStore.set('shadowing', 'lines');
  });

  describe('ways to practise', () => {
    afterEach(() => {
      practiceWayStore.set('listen', 'full');
      practiceWayStore.set('shadowing', 'lines');
    });

    const toEndOfFirstLine = (mode: AppMode, repeatCount?: RepeatCount) => {
      const t = setup(mode, { initialTime: 1, repeatCount });
      stepFrame();
      t.media.currentTime = 1.98;
      stepFrame();
      return t;
    };

    it('Full plays on, in Listen and in Shadowing', () => {
      practiceWayStore.set('shadowing', 'full');
      for (const mode of ['listen', 'shadowing'] as const) {
        const t = toEndOfFirstLine(mode);
        expect(t.media.paused).toBe(false);
        t.hook.unmount();
        rafQueue = [];
      }
    });

    it('Line by line stops at the end of the line in Listen too', () => {
      practiceWayStore.set('listen', 'lines');
      const t = toEndOfFirstLine('listen');
      expect(t.media.paused).toBe(true);
      expect(t.media.currentTime).toBeCloseTo(1.97);
      act(() => vi.advanceTimersByTime(20_000));
      expect(t.media.paused).toBe(true);
    });

    it('With pauses waits, then starts the next line', () => {
      practiceWayStore.set('shadowing', 'pauses');
      const t = toEndOfFirstLine('shadowing');
      expect(t.media.paused).toBe(true);
      act(() => vi.advanceTimersByTime(linePauseMs(backToBack[0]) - 50));
      expect(t.media.paused).toBe(true);
      act(() => vi.advanceTimersByTime(100));
      expect(t.media.paused).toBe(false);
      expect(t.media.currentTime).toBe(2);
      expect(t.activeSentenceRef.current?.id).toBe(2);
    });

    it('repeats the line first, then waits', () => {
      practiceWayStore.set('shadowing', 'pauses');
      const t = toEndOfFirstLine('shadowing', 2);
      act(() => vi.advanceTimersByTime(REPEAT_PAUSE_MS + 10));
      expect(t.media.currentTime).toBe(0);
      expect(t.media.paused).toBe(false);
    });
  });
});
