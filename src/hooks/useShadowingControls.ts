'use client';

import { useCallback, type MutableRefObject, type RefObject } from 'react';

import { useLessonLogic } from '@/hooks/useLessonLogic';
import { useMediaPlayer } from '@/hooks/useMediaPlayer';
import { cycleRepeatCount as getNextRepeatCount } from '@/lib/repeat-count';
import type { Sentence } from '@/types';

type MediaPlayer = ReturnType<typeof useMediaPlayer>;
type LessonLogic = ReturnType<typeof useLessonLogic>;

/** Repeat count and "next line" for Shadowing (Enter key and the tap button). */
export function useShadowingControls({
  repeatCount,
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
}: {
  repeatCount: MediaPlayer['repeatCount'];
  changeRepeatCount: MediaPlayer['changeRepeatCount'];
  mediaRef: MediaPlayer['mediaRef'];
  transcriptRef: RefObject<LessonLogic['transcript']>;
  activeSentenceRef: MutableRefObject<Sentence | null>;
  shadowingCompletedRef: LessonLogic['shadowingCompletedRef'];
  setShadowingCompleted: LessonLogic['setShadowingCompleted'];
  userSeekTargetRef: MediaPlayer['userSeekTargetRef'];
  setCurrentTime: MediaPlayer['setCurrentTime'];
  setIsPlaying: MediaPlayer['setIsPlaying'];
  loopTimeoutRef: MediaPlayer['loopTimeoutRef'];
  isLoopDelayingRef: MediaPlayer['isLoopDelayingRef'];
  sentencePlayCountRef: MediaPlayer['sentencePlayCountRef'];
  lastScrolledIndexRef: MutableRefObject<number>;
}) {
  const cycleRepeatCount = useCallback(() => {
    changeRepeatCount(getNextRepeatCount(repeatCount));
  }, [repeatCount, changeRepeatCount]);

  // Shadowing: mark the current line as shadowed, then jump to the next line and play it (Enter key).
  const handleShadowingNext = useCallback(() => {
    const media = mediaRef.current;
    if (!media) return;
    const tr = transcriptRef.current;
    if (tr.length === 0) return;

    if (loopTimeoutRef.current) {
      clearTimeout(loopTimeoutRef.current);
      loopTimeoutRef.current = null;
    }
    isLoopDelayingRef.current = false;
    sentencePlayCountRef.current = 0;

    const current =
      activeSentenceRef.current ??
      tr.find((s) => media.currentTime >= s.start && media.currentTime < s.end) ??
      null;

    if (current && !shadowingCompletedRef.current[current.id]) {
      setShadowingCompleted((prev) => {
        const next = { ...prev, [current.id]: true };
        shadowingCompletedRef.current = next;
        return next;
      });
    }

    const currentIdx = current ? tr.findIndex((s) => s.id === current.id) : -1;
    const next =
      currentIdx >= 0
        ? (currentIdx < tr.length - 1 ? tr[currentIdx + 1] : null)
        : (tr.find((s) => s.start > media.currentTime) ?? null);

    if (!next) {
      if (current) {
        activeSentenceRef.current = null;
        userSeekTargetRef.current = null;
        media.currentTime = current.end + 0.03;
        setCurrentTime(current.end + 0.05);
        media.pause();
        setIsPlaying(false);
      }
      return;
    }

    activeSentenceRef.current = next;
    userSeekTargetRef.current = next.id;
    lastScrolledIndexRef.current = -1;
    media.currentTime = next.start;
    setCurrentTime(next.start);
    media.play().catch(() => {});
  }, [
    mediaRef,
    activeSentenceRef,
    transcriptRef,
    setCurrentTime,
    setIsPlaying,
    userSeekTargetRef,
    shadowingCompletedRef,
    setShadowingCompleted,
    loopTimeoutRef,
    isLoopDelayingRef,
    sentencePlayCountRef,
    lastScrolledIndexRef,
  ]);

  // Tap version of the Shadowing Enter key: phones and iPads have no Enter key outside a text
  // field. Uses the exact same cleanup and advance steps as the keyboard path.
  const handleShadowingNextTap = useCallback(() => {
    handleShadowingNext();
  }, [handleShadowingNext]);

  return { cycleRepeatCount, handleShadowingNext, handleShadowingNextTap };
}
