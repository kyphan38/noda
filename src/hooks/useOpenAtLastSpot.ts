'use client';

import { useEffectEvent, useLayoutEffect, useRef, type MutableRefObject, type RefObject } from 'react';

import { useLessonLogic } from '@/hooks/useLessonLogic';
import { useMediaPlayer } from '@/hooks/useMediaPlayer';
import { findResumeTarget, type ResumeTarget } from '@/lib/progress';
import { scrollTranscriptRowIntoView } from '@/lib/transcript-scroll';
import type { AppMode, Sentence } from '@/types';

type MediaPlayer = ReturnType<typeof useMediaPlayer>;
type LessonLogic = ReturnType<typeof useLessonLogic>;

/** Opens a lesson in the tab and on the line it was left at. The sound stays off until Play. */
export function useOpenAtLastSpot({
  loadedProgress,
  selectedId,
  completedSentences,
  transcript,
  handleModeChange,
  mediaRef,
  setCurrentTime,
  activeSentenceRef,
  lastScrolledIndexRef,
  scrollContainerRef,
}: {
  loadedProgress: LessonLogic['loadedProgress'];
  selectedId: string | undefined;
  completedSentences: LessonLogic['completedSentences'];
  transcript: LessonLogic['transcript'];
  handleModeChange: (mode: AppMode) => unknown;
  mediaRef: MediaPlayer['mediaRef'];
  setCurrentTime: MediaPlayer['setCurrentTime'];
  activeSentenceRef: MutableRefObject<Sentence | null>;
  lastScrolledIndexRef: MutableRefObject<number>;
  scrollContainerRef: RefObject<HTMLDivElement | null>;
}) {
  // One load of a lesson is used once: later changes to its progress must not move the page.
  const used = useRef<LessonLogic['loadedProgress']>(null);
  const ready = !!loadedProgress && loadedProgress.lessonId === selectedId && transcript.length > 0;

  const go = useEffectEvent((target: ResumeTarget) => {
    const media = mediaRef.current;
    if (media) media.currentTime = target.time;
    setCurrentTime(target.time);
    activeSentenceRef.current = transcript[target.index] ?? null;
    lastScrolledIndexRef.current = -1;
    const container = scrollContainerRef.current;
    if (container && scrollTranscriptRowIntoView(container, target.index, 'instant')) {
      lastScrolledIndexRef.current = target.index;
    }
  });

  const open = useEffectEvent((): ResumeTarget | null => {
    if (!loadedProgress) return null;
    const target = findResumeTarget(loadedProgress.lastMode, loadedProgress.progress, completedSentences, transcript);
    if (target && target.mode !== 'listen') void handleModeChange(target.mode);
    return target;
  });

  // Before the paint, so the first tab does not flash by.
  useLayoutEffect(() => {
    if (!ready || used.current === loadedProgress) return;
    used.current = loadedProgress;
    const target = open();
    if (!target) return;
    // The tab change draws the lesson again, so the jump waits until the new one is on screen.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => go(target));
    });
    return () => cancelAnimationFrame(frame);
  }, [ready, loadedProgress]);
}
