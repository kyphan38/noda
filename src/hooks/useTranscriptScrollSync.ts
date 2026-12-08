'use client';

import { useLayoutEffect, useRef, type MutableRefObject, type RefObject } from 'react';
import { scrollDictationTargetRow } from '@/lib/transcript-scroll';
import type { AppMode, CompletedSentences, Sentence } from '@/types';

interface UseTranscriptScrollSyncOptions {
  appMode: AppMode;
  selectedItemId: string | undefined;
  selectedItemType: 'lesson' | undefined;
  currentTime: number;
  transcript: Sentence[];
  completedSentences: CompletedSentences;
  mediaRef: RefObject<HTMLMediaElement | null>;
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  lastScrolledIndexRef: MutableRefObject<number>;
  transcriptScrollByItemIdRef: RefObject<Map<string, number>>;
}

/**
 * Keeps the two transcript scroll layout effects together in their exact relative order:
 * 1) scroll to the target row when entering Dictation,
 * 2) restore saved scrollTop when returning to a previously opened lesson.
 */
export function useTranscriptScrollSync({
  appMode,
  selectedItemId,
  selectedItemType,
  currentTime,
  transcript,
  completedSentences,
  mediaRef,
  scrollContainerRef,
  lastScrolledIndexRef,
  transcriptScrollByItemIdRef,
}: UseTranscriptScrollSyncOptions) {
  const prevAppModeRef = useRef(appMode);

  useLayoutEffect(() => {
    const enteredDictation =
      appMode === 'dictation' &&
      prevAppModeRef.current !== 'dictation' &&
      selectedItemType === 'lesson' &&
      transcript.length > 0;

    prevAppModeRef.current = appMode;

    if (!enteredDictation) return;

    lastScrolledIndexRef.current = -1;
    const scrollAfterMount = () => {
      const mediaTime = mediaRef.current?.currentTime ?? currentTime;
      scrollDictationTargetRow(
        scrollContainerRef.current,
        transcript,
        mediaTime,
        completedSentences,
        lastScrolledIndexRef,
        'smooth'
      );
    };

    requestAnimationFrame(() => {
      requestAnimationFrame(scrollAfterMount);
    });
  }, [
    appMode,
    selectedItemType,
    currentTime,
    transcript,
    completedSentences,
    mediaRef,
    scrollContainerRef,
    lastScrolledIndexRef,
  ]);

  useLayoutEffect(() => {
    if (selectedItemType !== 'lesson' || !selectedItemId || transcript.length === 0) return;
    const saved = transcriptScrollByItemIdRef.current.get(selectedItemId);
    if (saved === undefined) return;
    lastScrolledIndexRef.current = -1;
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = saved;
    }
  }, [selectedItemId, selectedItemType, transcript.length, lastScrolledIndexRef, scrollContainerRef, transcriptScrollByItemIdRef]);
}
