'use client';

// Sentence click and the dictation input handlers of the lesson view.

import React, { useCallback, useEffect, useRef, type MutableRefObject, type RefObject } from 'react';
import { normalizeDictationTarget, alignDictationInput } from '@/lib/utils';
import { newMiss, SLOW_AFTER_MISSES, SLOW_FACTOR, wordAtLetter, wrongAttempt } from '@/lib/dictation-misses';
import { addRunAttempt, addRunMiss, finishRunLine, keepOldLine, type DictationRun } from '@/lib/dictation-run';
import { practiceWayStore } from '@/lib/practice-way';
import { countDictationLine } from '@/lib/db/days';
import { recordMiss } from '@/lib/db/misses';
import { recordMissedWords } from '@/lib/db/missed-words';
import { currentLessonStore, setSlowEnd, slowSentenceStore } from '@/lib/lesson-session';
import { scrollTranscriptRowIntoView } from '@/lib/transcript-scroll';
import { useMediaPlayer } from '@/hooks/useMediaPlayer';
import { useLessonLogic } from '@/hooks/useLessonLogic';
import type { Sentence } from '@/types';
import { SENTENCE_PRE_ROLL_SECONDS } from '@/constants';

type MediaPlayer = ReturnType<typeof useMediaPlayer>;
type LessonLogic = ReturnType<typeof useLessonLogic>;

export function useDictationHandlers({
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
  transcriptRef,
  userSeekTargetRef,
}: {
  activeSentenceRef: MutableRefObject<Sentence | null>;
  appModeRef: LessonLogic['appModeRef'];
  completedSentencesRef: LessonLogic['completedSentencesRef'];
  dictationInputsRef: RefObject<LessonLogic['dictationInputs']>;
  dictationReplayOnceRef: MutableRefObject<{ sentenceId: number; end: number } | null>;
  dictationRunRef: MutableRefObject<DictationRun>;
  isLoopDelayingRef: MediaPlayer['isLoopDelayingRef'];
  lastScrolledIndexRef: MutableRefObject<number>;
  loopTimeoutRef: MediaPlayer['loopTimeoutRef'];
  mediaRef: MediaPlayer['mediaRef'];
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  sentencePlayCountRef: MediaPlayer['sentencePlayCountRef'];
  setCompletedSentences: LessonLogic['setCompletedSentences'];
  setCurrentTime: MediaPlayer['setCurrentTime'];
  setDictationInputs: LessonLogic['setDictationInputs'];
  setIsPlaying: MediaPlayer['setIsPlaying'];
  transcriptRef: RefObject<LessonLogic['transcript']>;
  userSeekTargetRef: MediaPlayer['userSeekTargetRef'];
}) {
  // Misses this visit, per "lessonId:sentenceId" (N4 slows from SLOW_AFTER_MISSES).
  const missCountRef = useRef(new Map<string, number>());
  // Words already counted for a line this visit ("lessonId:sentenceId:word"), so a word
  // counts once per try, not once per wrong letter.
  const missedWordsRef = useRef(new Set<string>());
  const addMissedWord = useCallback((sentence: Sentence, word: string) => {
    const key = `${currentLessonStore.get()?.id ?? ''}:${sentence.id}:${word}`;
    if (missedWordsRef.current.has(key)) return;
    missedWordsRef.current.add(key);
    recordMissedWords([word]);
  }, []);
  // The speed chosen before a hard sentence slowed down.
  const baseRateRef = useRef<number | null>(null);

  const endSlow = useCallback(() => {
    const media = mediaRef.current;
    if (slowSentenceStore.get() !== null && media && baseRateRef.current !== null) media.playbackRate = baseRateRef.current;
    baseRateRef.current = null;
    slowSentenceStore.set(null);
  }, [mediaRef]);

  useEffect(() => {
    setSlowEnd(endSlow);
    // Another lesson: its sentences are not slow.
    const unsub = currentLessonStore.subscribe(endSlow);
    return () => {
      unsub();
      setSlowEnd(null);
    };
  }, [endSlow]);

  /** One mistake or hint, for the line and for its word. */
  const addMiss = useCallback((sentence: Sentence, word: string) => {
    const lesson = currentLessonStore.get();
    if (lesson) recordMiss(lesson, sentence, 1);
    addMissedWord(sentence, word);
    dictationRunRef.current = addRunMiss(dictationRunRef.current, sentence.id, word);
    const key = `${lesson?.id ?? ''}:${sentence.id}`;
    const total = (missCountRef.current.get(key) ?? 0) + 1;
    missCountRef.current.set(key, total);
    const media = mediaRef.current;
    if (total >= SLOW_AFTER_MISSES && slowSentenceStore.get() !== sentence.id && media) {
      if (slowSentenceStore.get() !== null) endSlow();
      baseRateRef.current = media.playbackRate;
      media.playbackRate = Math.round(media.playbackRate * SLOW_FACTOR * 100) / 100;
      slowSentenceStore.set(sentence.id);
    }
  }, [mediaRef, endSlow, addMissedWord, dictationRunRef]);

  const handleSentenceClick = useCallback((sentence: Sentence) => {
    if (slowSentenceStore.get() !== null && slowSentenceStore.get() !== sentence.id) endSlow();
    if (mediaRef.current) {
      const inDictation = appModeRef.current === 'dictation';
      // The "pre-roll" (a fraction of a second of lead-in before the clicked
      // sentence) must never land inside the PREVIOUS sentence's own [start, end)
      // cue window. When two cues sit back-to-back with a gap smaller than
      // SENTENCE_PRE_ROLL_SECONDS (including exactly 0, the normal case after the
      // overlap-clamp in parseTranscript), subtracting the pre-roll can seek to a
      // time that the playback loop resolves as "still the previous sentence" -
      // which then immediately re-triggers that previous sentence's own
      // pause-at-end / auto-rewind behavior and the UI snaps back to it instead
      // of landing on the sentence the user clicked. Clamp the lower bound to the
      // previous sentence's end so the pre-roll can never cross into it.
      const clickedIdx = transcriptRef.current.findIndex((s) => s.id === sentence.id);
      const prevSentence = clickedIdx > 0 ? transcriptRef.current[clickedIdx - 1] : null;
      const minSeekTarget = prevSentence ? prevSentence.end : 0;
      const seekTarget = inDictation
        ? sentence.start
        : Math.max(minSeekTarget, sentence.start - SENTENCE_PRE_ROLL_SECONDS);
      mediaRef.current.currentTime = seekTarget;
      setCurrentTime(sentence.start);
      activeSentenceRef.current = sentence;
      lastScrolledIndexRef.current = -1;
      sentencePlayCountRef.current = 0;
      userSeekTargetRef.current = sentence.id;
      if (loopTimeoutRef.current) {
        clearTimeout(loopTimeoutRef.current);
        loopTimeoutRef.current = null;
      }
      isLoopDelayingRef.current = false;
      if (inDictation) {
        dictationReplayOnceRef.current = { sentenceId: sentence.id, end: sentence.end };
        const container = scrollContainerRef.current;
        if (clickedIdx >= 0 && container && scrollTranscriptRowIntoView(container, clickedIdx, 'smooth')) {
          lastScrolledIndexRef.current = clickedIdx;
        }
      }
      if (mediaRef.current.paused) {
        mediaRef.current.play().catch(() => {});
      }
    }
  }, [activeSentenceRef, mediaRef, appModeRef, setCurrentTime, lastScrolledIndexRef, loopTimeoutRef, isLoopDelayingRef, dictationReplayOnceRef, transcriptRef, scrollContainerRef, sentencePlayCountRef, userSeekTargetRef, endSlow]);

  const handleDictationChange = useCallback((sentence: Sentence, val: string, opts?: { silent?: boolean }) => {
    const targetNorm = normalizeDictationTarget(sentence.text);
    const aligned = alignDictationInput(val, targetNorm);
    if (!opts?.silent) {
      const prev = dictationInputsRef.current[sentence.id] || '';
      const missed = newMiss(prev, aligned, targetNorm);
      if (missed) addMiss(sentence, missed);
      const wrong = wrongAttempt(aligned, targetNorm);
      if (wrong) dictationRunRef.current = addRunAttempt(dictationRunRef.current, sentence.id, wrong.word, wrong.typed);
    }
    setDictationInputs((prev) => ({ ...prev, [sentence.id]: aligned }));

    const targetLetters = targetNorm.replace(/ /g, '');
    const inputLetters = aligned.replace(/ /g, '');

    if (
      targetLetters.length > 0 &&
      inputLetters.length === targetLetters.length &&
      inputLetters === targetLetters
    ) {
      const before = dictationRunRef.current;
      const gaps = practiceWayStore.get('dictation') === 'gaps';
      const run = finishRunLine(before, sentence.id, gaps);
      dictationRunRef.current = run;
      // Only new lines show progress: one done before is known by heart.
      if (run !== before && !run.again) countDictationLine(gaps, run.lines[sentence.id].n === 0);
      setCompletedSentences((prev) => {
        const next = { ...prev, [sentence.id]: true };
        completedSentencesRef.current = next;
        return next;
      });

      if (loopTimeoutRef.current) {
        clearTimeout(loopTimeoutRef.current);
        isLoopDelayingRef.current = false;
      }

      const idx = transcriptRef.current.findIndex((s) => s.id === sentence.id);
      const container = scrollContainerRef.current;
      if (idx >= 0 && container && scrollTranscriptRowIntoView(container, idx, 'smooth')) {
        lastScrolledIndexRef.current = idx;
      }
    }
  }, [setDictationInputs, setCompletedSentences, completedSentencesRef, loopTimeoutRef, isLoopDelayingRef, transcriptRef, scrollContainerRef, lastScrolledIndexRef, addMiss, dictationInputsRef, dictationRunRef]);

  const handleDictationKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>, sentence: Sentence) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const isCompleted = !!completedSentencesRef.current[sentence.id];
      if (!isCompleted) return;

      const tr = transcriptRef.current;
      const idx = tr.findIndex((s) => s.id === sentence.id);
      const nextSentence = idx >= 0 && idx < tr.length - 1 ? tr[idx + 1] : null;
      endSlow();

      if (mediaRef.current) {
        // Clean up any pending repeat timeout from the previous sentence
        if (loopTimeoutRef.current) {
          clearTimeout(loopTimeoutRef.current);
          loopTimeoutRef.current = null;
        }
        isLoopDelayingRef.current = false;
        sentencePlayCountRef.current = 0;

        if (nextSentence) {
          activeSentenceRef.current = nextSentence;
          dictationReplayOnceRef.current = { sentenceId: nextSentence.id, end: nextSentence.end };
          userSeekTargetRef.current = nextSentence.id;
          mediaRef.current.currentTime = nextSentence.start;
          setCurrentTime(nextSentence.start);
          lastScrolledIndexRef.current = -1;
          mediaRef.current.play().catch(() => {});
        } else {
          // last sentence: park at end
          activeSentenceRef.current = null;
          userSeekTargetRef.current = null;
          mediaRef.current.currentTime = sentence.end + 0.03;
          setCurrentTime(sentence.end + 0.05);
          mediaRef.current.pause();
          setIsPlaying(false);
        }
      }
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      const t = normalizeDictationTarget(sentence.text);
      const tLetters = t.replace(/ /g, '');
      const cur = dictationInputsRef.current[sentence.id] || '';
      const curLetters = cur.replace(/ /g, '');
      let li = 0;
      while (li < curLetters.length && li < tLetters.length && curLetters[li] === tLetters[li]) li++;
      if (li >= tLetters.length) return;
      // A hint counts as a miss, for the line and for its word.
      const hinted = wordAtLetter(t, li);
      if (hinted) addMiss(sentence, hinted);
      handleDictationChange(sentence, tLetters.slice(0, li + 1));
    } else if (e.key === 'Control') {
      e.preventDefault();
      if (loopTimeoutRef.current) {
        clearTimeout(loopTimeoutRef.current);
        loopTimeoutRef.current = null;
      }
      isLoopDelayingRef.current = false;
      sentencePlayCountRef.current = 0;
      if (mediaRef.current) {
        activeSentenceRef.current = sentence;
        dictationReplayOnceRef.current = { sentenceId: sentence.id, end: sentence.end };
        userSeekTargetRef.current = sentence.id;
        mediaRef.current.currentTime = sentence.start;
        setCurrentTime(sentence.start);
        mediaRef.current.play().catch(() => {});
      }
    }
  }, [activeSentenceRef, completedSentencesRef, transcriptRef, dictationInputsRef, mediaRef, setCurrentTime, setIsPlaying, lastScrolledIndexRef, loopTimeoutRef, isLoopDelayingRef, dictationReplayOnceRef, handleDictationChange, sentencePlayCountRef, userSeekTargetRef, addMiss, endSlow]);

  const handleDictationRetry = useCallback((sentence: Sentence) => {
    const key = `${currentLessonStore.get()?.id ?? ''}:${sentence.id}`;
    missCountRef.current.delete(key);
    if (slowSentenceStore.get() === sentence.id) endSlow();
    if (completedSentencesRef.current[sentence.id]) dictationRunRef.current = keepOldLine(dictationRunRef.current, sentence.id);

    setCompletedSentences((prev) => {
      const next = { ...prev };
      delete next[sentence.id];
      completedSentencesRef.current = next;
      return next;
    });
    setDictationInputs((prev) => {
      const next = { ...prev };
      delete next[sentence.id];
      return next;
    });

    // If the user clicked Rewrite on a completed row that is not currently active,
    // activate it right away so they can start typing without a second click.
    const media = mediaRef.current;
    const isAlreadyActive =
      media != null && media.currentTime >= sentence.start && media.currentTime < sentence.end;
    if (media && !isAlreadyActive) {
      if (loopTimeoutRef.current) {
        clearTimeout(loopTimeoutRef.current);
        loopTimeoutRef.current = null;
      }
      isLoopDelayingRef.current = false;
      sentencePlayCountRef.current = 0;
      activeSentenceRef.current = sentence;
      userSeekTargetRef.current = sentence.id;
      dictationReplayOnceRef.current = { sentenceId: sentence.id, end: sentence.end };
      media.currentTime = sentence.start;
      setCurrentTime(sentence.start);
      lastScrolledIndexRef.current = -1;
    }
  }, [
    activeSentenceRef,
    completedSentencesRef,
    dictationReplayOnceRef,
    dictationRunRef,
    endSlow,
    isLoopDelayingRef,
    lastScrolledIndexRef,
    loopTimeoutRef,
    mediaRef,
    sentencePlayCountRef,
    setCompletedSentences,
    setCurrentTime,
    setDictationInputs,
    userSeekTargetRef,
  ]);

  /** Clears the current tab's progress, with a short Undo window instead of a confirm dialog. */

  return { handleSentenceClick, handleDictationChange, handleDictationKeyDown, handleDictationRetry };
}
