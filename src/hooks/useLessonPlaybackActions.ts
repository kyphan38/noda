'use client';

import type React from 'react';
import { useCallback, useEffect, type MutableRefObject, type RefObject } from 'react';
import { endSlowNow, playRangeStore } from '@/lib/lesson-session';
import { resetRun, type DictationRun } from '@/lib/dictation-run';
import { countDone } from '@/lib/lessonLayout';
import { isLineByLine, practiceWayStore } from '@/lib/practice-way';
import type { AppToast } from '@/components/AppModals';
import type { AppMode, CompletedSentences, DictationInputs, LessonItem, Sentence } from '@/types';

/** How long the Undo button stays up after a progress reset. */
const RESET_UNDO_MS = 6000;

interface UseLessonPlaybackActionsOptions {
  selectedItem: { id: string; type: 'lesson'; data: LessonItem } | null;
  selectedItemRef: RefObject<{ id: string; type: 'lesson'; data: LessonItem } | null>;
  appMode: AppMode;
  appModeRef: RefObject<AppMode>;
  applyLessonAppMode: (mode: AppMode) => Promise<void>;
  mediaRef: RefObject<HTMLMediaElement | null>;
  transcriptRef: RefObject<Sentence[]>;
  activeSentenceRef: MutableRefObject<Sentence | null>;
  dictationReplayOnceRef: MutableRefObject<{ sentenceId: number; end: number } | null>;
  userSeekTargetRef: MutableRefObject<number | null>;
  sentencePlayCountRef: MutableRefObject<number>;
  lastScrolledIndexRef: MutableRefObject<number>;
  loopTimeoutRef: MutableRefObject<ReturnType<typeof setTimeout> | null>;
  isLoopDelayingRef: MutableRefObject<boolean>;
  completedSentencesRef: MutableRefObject<CompletedSentences>;
  dictationInputsRef: RefObject<DictationInputs>;
  dictationRunRef: MutableRefObject<DictationRun>;
  shadowingCompletedRef: MutableRefObject<CompletedSentences>;
  setCurrentTime: (t: number) => void;
  setIsPlaying: (v: boolean) => void;
  handleSeek: (t: number) => void;
  togglePlayPause: () => void;
  setCompletedSentences: React.Dispatch<React.SetStateAction<CompletedSentences>>;
  setDictationInputs: React.Dispatch<React.SetStateAction<DictationInputs>>;
  setShadowingCompleted: React.Dispatch<React.SetStateAction<CompletedSentences>>;
  setHeaderItemMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setToast: React.Dispatch<React.SetStateAction<AppToast | null>>;
}

/**
 * Coordinates lesson playback transitions (mode switch, seek, play/pause, progress reset
 * with Undo) and clears stale playback refs on lesson/mode changes.
 */
export function useLessonPlaybackActions({
  selectedItem,
  selectedItemRef,
  appMode,
  appModeRef,
  applyLessonAppMode,
  mediaRef,
  transcriptRef,
  activeSentenceRef,
  dictationReplayOnceRef,
  userSeekTargetRef,
  sentencePlayCountRef,
  lastScrolledIndexRef,
  loopTimeoutRef,
  isLoopDelayingRef,
  completedSentencesRef,
  dictationInputsRef,
  dictationRunRef,
  shadowingCompletedRef,
  setCurrentTime,
  setIsPlaying,
  handleSeek,
  togglePlayPause,
  setCompletedSentences,
  setDictationInputs,
  setShadowingCompleted,
  setHeaderItemMenuOpen,
  setToast,
}: UseLessonPlaybackActionsOptions) {
  const handleModeChange = useCallback(
    async (mode: AppMode, fromStart = false) => {
      if (selectedItemRef.current?.type === 'lesson') {
        // A tab change keeps the line you are on; only opening a lesson starts at 0:00.
        const el = mediaRef.current;
        el?.pause();
        if (el && fromStart) el.currentTime = 0;
        const t = el && Number.isFinite(el.currentTime) ? el.currentTime : 0;
        if (fromStart) setCurrentTime(0);
        activeSentenceRef.current = transcriptRef.current.find((s) => t >= s.start && t < s.end) ?? null;
        dictationReplayOnceRef.current = null;
        userSeekTargetRef.current = null;
        sentencePlayCountRef.current = 0;
        playRangeStore.set(null);
        setIsPlaying(false);
        if (mode === 'dictation') {
          lastScrolledIndexRef.current = -1;
        }
      }
      await applyLessonAppMode(mode);
    },
    [
      activeSentenceRef,
      applyLessonAppMode,
      dictationReplayOnceRef,
      lastScrolledIndexRef,
      mediaRef,
      selectedItemRef,
      sentencePlayCountRef,
      setCurrentTime,
      setIsPlaying,
      transcriptRef,
      userSeekTargetRef,
    ]
  );

  useEffect(() => {
    setHeaderItemMenuOpen(false);
    // An Undo belongs to the lesson it was offered on; drop it when the lesson changes.
    setToast((t) => (t?.action ? null : t));
    activeSentenceRef.current = null;
    dictationReplayOnceRef.current = null;
    userSeekTargetRef.current = null;
    sentencePlayCountRef.current = 0;
    playRangeStore.set(null);
    // A silence that has not ended must not start the next lesson.
    if (loopTimeoutRef.current) clearTimeout(loopTimeoutRef.current);
    loopTimeoutRef.current = null;
    isLoopDelayingRef.current = false;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- refs are stable
  }, [selectedItem?.id]);

  // Another tab or another way to practise: a silence that is running ends here.
  useEffect(() => {
    const stopWait = () => {
      if (loopTimeoutRef.current) {
        clearTimeout(loopTimeoutRef.current);
        loopTimeoutRef.current = null;
      }
      isLoopDelayingRef.current = false;
    };
    stopWait();
    return practiceWayStore.subscribe(stopWait);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- loopTimeoutRef/isLoopDelayingRef are stable refs
  }, [appMode]);

  const handleSeekLesson = useCallback(
    (time: number) => {
      handleSeek(time);
      dictationReplayOnceRef.current = null;
      userSeekTargetRef.current = null;
      sentencePlayCountRef.current = 0;
      playRangeStore.set(null);
      endSlowNow();
      activeSentenceRef.current =
        transcriptRef.current.find((s) => time >= s.start && time < s.end) ?? null;
    },
    [activeSentenceRef, dictationReplayOnceRef, handleSeek, sentencePlayCountRef, transcriptRef, userSeekTargetRef]
  );

  const togglePlayPauseLesson = useCallback(() => {
    const media = mediaRef.current;
    if (!media) return;
    // Paragraph dictation manages its own range playback; do not clobber it with
    // single-sentence dictation/shadowing seek rules.
    if (playRangeStore.get()) {
      togglePlayPause();
      return;
    }
    const mode = appModeRef.current;
    // Play during the silence after a line: do not wait, go on.
    if (media.paused && isLoopDelayingRef.current && !isLineByLine(practiceWayStore.get(mode))) {
      if (loopTimeoutRef.current) clearTimeout(loopTimeoutRef.current);
      loopTimeoutRef.current = null;
      isLoopDelayingRef.current = false;
      sentencePlayCountRef.current = 0;
      const tr = transcriptRef.current;
      const next = tr[tr.findIndex((sent) => sent.id === activeSentenceRef.current?.id) + 1];
      if (activeSentenceRef.current && next) {
        activeSentenceRef.current = next;
        userSeekTargetRef.current = next.id;
        media.currentTime = next.start;
        setCurrentTime(next.start);
      }
      togglePlayPause();
      return;
    }
    if (media.paused && (mode === 'dictation' || isLineByLine(practiceWayStore.get(mode)))) {
      const tr = transcriptRef.current;
      const s =
        activeSentenceRef.current ??
        tr.find((sent) => media.currentTime >= sent.start && media.currentTime < sent.end) ??
        null;
      if (s) {
        if (media.currentTime >= s.end - 0.08) {
          media.currentTime = s.start;
          setCurrentTime(s.start);
          activeSentenceRef.current = s;
          userSeekTargetRef.current = s.id;
          sentencePlayCountRef.current = 0;
          lastScrolledIndexRef.current = -1;
          if (loopTimeoutRef.current) {
            clearTimeout(loopTimeoutRef.current);
            loopTimeoutRef.current = null;
          }
          isLoopDelayingRef.current = false;
        }
        if (mode === 'dictation') {
          dictationReplayOnceRef.current = { sentenceId: s.id, end: s.end };
        }
      } else if (mode === 'dictation') {
        // Audio is parked in a gap - seek to the next sentence's start
        const next = tr.find((sent) => sent.start > media.currentTime);
        if (next) {
          media.currentTime = next.start;
          setCurrentTime(next.start);
          activeSentenceRef.current = next;
          userSeekTargetRef.current = next.id;
          dictationReplayOnceRef.current = { sentenceId: next.id, end: next.end };
        }
      }
    }
    togglePlayPause();
  }, [
    activeSentenceRef,
    appModeRef,
    dictationReplayOnceRef,
    isLoopDelayingRef,
    lastScrolledIndexRef,
    loopTimeoutRef,
    mediaRef,
    sentencePlayCountRef,
    setCurrentTime,
    togglePlayPause,
    transcriptRef,
    userSeekTargetRef,
  ]);

  const handleResetProgress = useCallback(() => {
    const lessonId = selectedItemRef.current?.id;
    if (!lessonId) return;
    const stillSameLesson = () => selectedItemRef.current?.id === lessonId;

    if (appMode === 'shadowing') {
      const before = shadowingCompletedRef.current;
      setShadowingCompleted({});
      shadowingCompletedRef.current = {};
      setToast({
        message: 'Shadowing progress reset',
        type: 'info',
        durationMs: RESET_UNDO_MS,
        action: {
          label: 'Undo',
          onClick: () => {
            if (!stillSameLesson()) return;
            setShadowingCompleted(before);
            shadowingCompletedRef.current = before;
          },
        },
      });
      return;
    }

    const beforeCompleted = completedSentencesRef.current;
    const beforeInputs = dictationInputsRef.current;
    const beforeRun = dictationRunRef.current;
    dictationRunRef.current = resetRun(beforeRun, countDone(beforeCompleted) > 0);
    setDictationInputs({});
    setCompletedSentences({});
    completedSentencesRef.current = {};
    setToast({
      message: 'Dictation progress reset',
      type: 'info',
      durationMs: RESET_UNDO_MS,
      action: {
        label: 'Undo',
        onClick: () => {
          if (!stillSameLesson()) return;
          setCompletedSentences(beforeCompleted);
          completedSentencesRef.current = beforeCompleted;
          setDictationInputs(beforeInputs);
          dictationRunRef.current = beforeRun;
        },
      },
    });
  }, [
    appMode,
    completedSentencesRef,
    dictationInputsRef,
    dictationRunRef,
    selectedItemRef,
    setCompletedSentences,
    setDictationInputs,
    setShadowingCompleted,
    setToast,
    shadowingCompletedRef,
  ]);

  return {
    handleModeChange,
    handleSeekLesson,
    togglePlayPauseLesson,
    handleResetProgress,
  };
}
