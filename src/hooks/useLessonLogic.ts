import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useKept } from '@/hooks/useKept';
import { watchUid } from '@/lib/auth/uid-hint';
import { AppMode, ExpandedSections } from '@/types';
import { DEFAULT_APP_MODE, DICTATION_SAVE_DEBOUNCE_MS, SAVE_PROGRESS_DELAY_MS } from '@/constants';
import { parseTranscript } from '@/lib/utils';
import type { LessonProgressRecord } from '@/lib/progress';
import { donePercent } from '@/lib/lessonLayout';
import {
  RECENT_LESSON_COUNT,
  lessonRowsShallowEqual,
  mapLessonsToRows,
  type LessonRow,
} from '@/lib/lessonRows';
import { emptyRun, type DictationRun } from '@/lib/dictation-run';
import { currentLessonStore } from '@/lib/lesson-session';
import { listenAgainIds } from '@/lib/listen-again';
import {
  deleteLessonFirestore,
  getLessonFirestore,
  renameLessonFirestore,
  resolveLessonMediaUrl,
  subscribeLessonsFirestore,
  fillLessonLengthsFirestore,
  touchLessonAccessedFirestore,
  updateLessonProgressFirestore,
  updateShadowingProgressFirestore,
} from '@/lib/db';

export function useLessonLogic(
  setMediaFile: (file: File | null) => void,
  setMediaURL: (url: string | null) => void
) {
  const [transcriptText, setTranscriptText] = useState<string>('');
  const [appMode, setAppMode] = useState<AppMode>(DEFAULT_APP_MODE);
  const [dictationInputs, setDictationInputs] = useState<Record<number, string>>({});
  const [completedSentences, setCompletedSentences] = useState<Record<number, boolean>>({});
  const [shadowingCompleted, setShadowingCompleted] = useState<Record<number, boolean>>({});
  /** Saved progress + last tab of the loaded lesson, as read at load time (to open at the last spot). */
  const [loadedProgress, setLoadedProgress] = useState<{
    lessonId: string;
    progress: LessonProgressRecord;
    lastMode?: AppMode;
  } | null>(null);
  const [isStarted, setIsStarted] = useState<boolean>(false);
  const currentLessonIdRef = useRef<string | null>(null);
  const lessonLoadGenerationRef = useRef(0);

  const [lessonsList, setLessonsList] = useKept<LessonRow[]>('listen.lessons', []);
  const [isListLoading, setIsListLoading] = useState(true);
  /** True between picking a lesson and its transcript/progress being in state. */
  const [isLessonLoading, setIsLessonLoading] = useState(false);
  /** Ids of the most recently opened lessons, newest first (the snapshot is ordered by lastAccessed). */
  const [recentLessonIds, setRecentLessonIds] = useKept<string[]>('listen.recent', []);
  /** Lessons worked on, then left for a week (N9), for the welcome screen. */
  const [listenAgain, setListenAgain] = useKept<string[]>('listen.again', []);
  const [currentLessonId, setCurrentLessonId] = useState<string | null>(null);
  /** Firebase Storage path of the loaded lesson's media (for the shadowing-pattern Cloud Function). */
  const [mediaStoragePath, setMediaStoragePath] = useState<string | null>(null);
  /** YouTube video of the loaded lesson; null for uploaded media. */
  const [youtubeVideoId, setYoutubeVideoId] = useState<string | null>(null);
  const [lessonName, setLessonName] = useState<string>('');
  // Start closed on a phone: opening then closing it on mount slides the drawer across the screen.
  const [lessonToDelete, setLessonToDelete] = useState<string | null>(null);
  const [expandedSections, setExpandedSections] = useKept<ExpandedSections>('listen.open', {
    lessons: true,
    trash: false,
  });

  const appModeRef = useRef<AppMode>(appMode);
  const completedSentencesRef = useRef<Record<number, boolean>>(completedSentences);
  const dictationInputsRef = useRef<Record<number, string>>({});
  const shadowingCompletedRef = useRef<Record<number, boolean>>({});
  /** Result of this go through the dictation; saved together with the inputs, which change with it. */
  const dictationRunRef = useRef<DictationRun>(emptyRun());

  useEffect(() => {
    appModeRef.current = appMode;
  }, [appMode]);

  // Other parts (dictation misses) need the open lesson without prop drilling.
  useEffect(() => {
    currentLessonStore.set(currentLessonId ? { id: currentLessonId, name: lessonName, youtube: !!youtubeVideoId } : null);
  }, [currentLessonId, lessonName, youtubeVideoId]);

  useEffect(() => {
    completedSentencesRef.current = completedSentences;
  }, [completedSentences]);

  useEffect(() => {
    dictationInputsRef.current = dictationInputs;
  }, [dictationInputs]);

  useEffect(() => {
    shadowingCompletedRef.current = shadowingCompleted;
  }, [shadowingCompleted]);

  const transcript = useMemo(() => parseTranscript(transcriptText), [transcriptText]);

  useEffect(() => {
    let listUnsubscribe: (() => void) | null = null;

    const unsubAuth = watchUid((uid) => {
      listUnsubscribe?.();
      listUnsubscribe = null;

      if (!uid) {
        setLessonsList([]);
        setIsListLoading(false);
        return;
      }

      setIsListLoading(true);
      let didReceiveFirstSnapshot = false;
      try {
        listUnsubscribe = subscribeLessonsFirestore(
          (lessons) => {
            const next = mapLessonsToRows(lessons);
            // Only the row text needs it: when it fails, it runs again the next time the app opens.
            fillLessonLengthsFirestore(lessons).catch((error) => console.warn('Could not work out lesson lengths', error));
            setLessonsList((prev) =>
              lessonRowsShallowEqual(
                prev as unknown as Record<string, unknown>[],
                next as unknown as Record<string, unknown>[]
              )
                ? prev
                : next
            );
            const recent = lessons.filter((l) => !l.isTrashed).slice(0, RECENT_LESSON_COUNT).map((l) => l.id);
            setRecentLessonIds((prev) => (prev.join() === recent.join() ? prev : recent));
            const again = listenAgainIds(
              lessons.map((l) => ({
                id: l.id,
                isTrashed: !!l.isTrashed,
                lastAccessed: l.lastAccessed,
                dictationPercent: donePercent(l.dictationDone, l.completedSentences, l.totalSentences),
                shadowingPercent: donePercent(l.shadowingDone, l.progress?.shadowing?.completed, l.totalSentences),
              })),
              Date.now(),
            );
            setListenAgain((prev) => (prev.join() === again.join() ? prev : again));
            if (!didReceiveFirstSnapshot) {
              didReceiveFirstSnapshot = true;
              setIsListLoading(false);
            }
          },
          (error) => {
            console.error('Failed to subscribe lessons', error);
            if (!didReceiveFirstSnapshot) {
              didReceiveFirstSnapshot = true;
              setIsListLoading(false);
            }
          }
        );
      } catch (error) {
        console.error('Failed to initialize lessons subscription', error);
        setIsListLoading(false);
      }
    });

    return () => {
      unsubAuth();
      listUnsubscribe?.();
    };
  }, [setLessonsList, setListenAgain, setRecentLessonIds]);

  const progressSaveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dictationSaveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!currentLessonId || !isStarted) {
      if (progressSaveTimeoutRef.current) {
        clearTimeout(progressSaveTimeoutRef.current);
        progressSaveTimeoutRef.current = null;
      }
      return;
    }
    if (progressSaveTimeoutRef.current) {
      clearTimeout(progressSaveTimeoutRef.current);
      progressSaveTimeoutRef.current = null;
    }
    progressSaveTimeoutRef.current = setTimeout(() => {
      progressSaveTimeoutRef.current = null;
      updateLessonProgressFirestore(currentLessonId, completedSentencesRef.current).catch((error) => {
        console.error('Failed to persist lesson progress', error);
      });
    }, SAVE_PROGRESS_DELAY_MS);
    return () => {
      if (progressSaveTimeoutRef.current) {
        clearTimeout(progressSaveTimeoutRef.current);
        progressSaveTimeoutRef.current = null;
      }
    };
  }, [completedSentences, currentLessonId, isStarted]);

  useEffect(() => {
    if (!currentLessonId || !isStarted) {
      if (dictationSaveTimeoutRef.current) {
        clearTimeout(dictationSaveTimeoutRef.current);
        dictationSaveTimeoutRef.current = null;
      }
      return;
    }
    if (dictationSaveTimeoutRef.current) {
      clearTimeout(dictationSaveTimeoutRef.current);
      dictationSaveTimeoutRef.current = null;
    }
    dictationSaveTimeoutRef.current = setTimeout(() => {
      dictationSaveTimeoutRef.current = null;
      updateLessonProgressFirestore(currentLessonId, completedSentencesRef.current, {
        dictationInputs: dictationInputsRef.current,
        dictationRun: dictationRunRef.current,
      }).catch((error) => {
        console.error('Failed to persist dictation draft', error);
      });
    }, DICTATION_SAVE_DEBOUNCE_MS);
    return () => {
      if (dictationSaveTimeoutRef.current) {
        clearTimeout(dictationSaveTimeoutRef.current);
        dictationSaveTimeoutRef.current = null;
      }
    };
  }, [dictationInputs, currentLessonId, isStarted]);

  const shadowingSaveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (shadowingSaveTimeoutRef.current) {
      clearTimeout(shadowingSaveTimeoutRef.current);
      shadowingSaveTimeoutRef.current = null;
    }
    if (!currentLessonId || !isStarted) return;
    shadowingSaveTimeoutRef.current = setTimeout(() => {
      shadowingSaveTimeoutRef.current = null;
      updateShadowingProgressFirestore(currentLessonId, shadowingCompletedRef.current).catch((error) => {
        console.error('Failed to persist shadowing progress', error);
      });
    }, SAVE_PROGRESS_DELAY_MS);
    return () => {
      if (shadowingSaveTimeoutRef.current) {
        clearTimeout(shadowingSaveTimeoutRef.current);
        shadowingSaveTimeoutRef.current = null;
      }
    };
  }, [shadowingCompleted, currentLessonId, isStarted]);

  /**
   * Writes any debounced save that is still waiting, right now, for the lesson that is
   * loaded. Call before the loaded lesson changes: otherwise the effect cleanup cancels
   * the timer and the last edits (up to the debounce delay) are lost.
   */
  const flushPendingSaves = useCallback(() => {
    const lessonId = currentLessonIdRef.current;
    const progressPending = !!progressSaveTimeoutRef.current || !!dictationSaveTimeoutRef.current;
    const shadowingPending = !!shadowingSaveTimeoutRef.current;
    for (const ref of [progressSaveTimeoutRef, dictationSaveTimeoutRef, shadowingSaveTimeoutRef]) {
      if (ref.current) {
        clearTimeout(ref.current);
        ref.current = null;
      }
    }
    if (!lessonId) return;
    if (progressPending) {
      updateLessonProgressFirestore(lessonId, completedSentencesRef.current, {
        dictationInputs: dictationInputsRef.current,
        dictationRun: dictationRunRef.current,
      }).catch((error) => console.error('Failed to flush lesson progress', error));
    }
    if (shadowingPending) {
      updateShadowingProgressFirestore(lessonId, shadowingCompletedRef.current).catch((error) =>
        console.error('Failed to flush shadowing progress', error)
      );
    }
  }, []);

  // Leaving the page (tab close, app switch on mobile): best-effort flush.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flushPendingSaves();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [flushPendingSaves]);

  /**
   * Loads a lesson into state. Resolves 'superseded' when another load started in the
   * meantime, and 'failed' when the lesson is missing or could not be read.
   */
  const handleLoadLesson = async (id: string): Promise<'loaded' | 'failed' | 'superseded'> => {
    const myGen = ++lessonLoadGenerationRef.current;
    // Save the outgoing lesson, then stop all saving until the new lesson's state is in:
    // until then, state still holds the old lesson's progress.
    flushPendingSaves();
    setIsStarted(false);
    setIsLessonLoading(true);
    try {
      const lesson = await getLessonFirestore(id);
      if (myGen !== lessonLoadGenerationRef.current) return 'superseded';
      if (lesson) {
        // Re-derive the download URL from `mediaPath` instead of trusting the
        // `mediaUrl` frozen in at upload time: that stored URL hardcodes the
        // bucket name and download token, both of which change when the app
        // moves to another Firebase project. See PLAN-project-split.md § 1.
        // YouTube lessons have nothing in Storage to resolve.
        const hasMedia = lesson.source !== 'youtube' && !!(lesson.mediaPath || lesson.mediaUrl);
        const freshMediaUrl = hasMedia ? await resolveLessonMediaUrl(lesson) : null;
        if (myGen !== lessonLoadGenerationRef.current) return 'superseded';
        // Everything below lands in one render, so no save effect ever sees the new
        // lesson id next to the previous lesson's progress.
        currentLessonIdRef.current = lesson.id;
        setCurrentLessonId(lesson.id);
        setMediaStoragePath(lesson.mediaPath ?? null);
        setYoutubeVideoId(lesson.source === 'youtube' ? (lesson.youtubeVideoId ?? null) : null);
        setLessonName(lesson.name);
        setMediaFile(null);
        setMediaURL(freshMediaUrl);

        setTranscriptText(lesson.transcriptText);
        dictationRunRef.current = lesson.dictationRun ?? emptyRun();
        setCompletedSentences(lesson.completedSentences || {});
        setShadowingCompleted(lesson.progress?.shadowing?.completed ?? {});
        setLoadedProgress({ lessonId: lesson.id, progress: lesson.progress ?? {}, lastMode: lesson.lastMode });
        const rawDraft = lesson.dictationInputs ?? {};
        setDictationInputs(
          Object.fromEntries(
            Object.entries(rawDraft).map(([k, v]) => [Number(k), v])
          ) as Record<number, string>
        );
        const hasTranscript = !!(lesson.transcriptText && lesson.transcriptText.trim());
        setIsStarted(!!freshMediaUrl || hasTranscript);
        setAppMode('listen');
        setIsLessonLoading(false);

        // Not worth failing the load over; the lesson is already on screen.
        touchLessonAccessedFirestore(lesson.id).catch((e) => console.warn('Could not mark lesson accessed', e));
        return 'loaded';
      }
      return 'failed';
    } catch (e) {
      console.error('Failed to load lesson', e);
      return myGen === lessonLoadGenerationRef.current ? 'failed' : 'superseded';
    } finally {
      if (myGen === lessonLoadGenerationRef.current) setIsLessonLoading(false);
    }
  };

  const bumpLessonLoadGeneration = useCallback(() => {
    lessonLoadGenerationRef.current += 1;
  }, []);

  const handleNewLesson = () => {
    bumpLessonLoadGeneration();
    flushPendingSaves();
    setIsLessonLoading(false);
    currentLessonIdRef.current = null;
    setCurrentLessonId(null);
    setMediaStoragePath(null);
    setYoutubeVideoId(null);
    setLessonName('');
    setMediaFile(null);
    setMediaURL(null);
    setTranscriptText('');
    dictationRunRef.current = emptyRun();
    setCompletedSentences({});
    setShadowingCompleted({});
    setLoadedProgress(null);
    setDictationInputs({});
    setIsStarted(false);
    setAppMode('listen');
  };

  const handleRenameLesson = async (id: string, newName: string) => {
    await renameLessonFirestore(id, newName);
    if (currentLessonId === id) {
      setLessonName(newName);
    }
  };

  const handleDeletePermanently = async (id: string) => {
    if (currentLessonIdRef.current === id) {
      // Pending saves belong to the lesson being deleted; writing them would fail.
      for (const ref of [progressSaveTimeoutRef, dictationSaveTimeoutRef, shadowingSaveTimeoutRef]) {
        if (ref.current) {
          clearTimeout(ref.current);
          ref.current = null;
        }
      }
    }
    await deleteLessonFirestore(id);
    if (currentLessonId === id) {
      handleNewLesson();
    }
    setLessonToDelete(null);
  };

  const applyAppMode = async (mode: AppMode) => {
    appModeRef.current = mode;
    setAppMode(mode);
  };

  return {
    transcriptText,
    setTranscriptText,
    appMode,
    setAppMode,
    dictationInputs,
    setDictationInputs,
    completedSentences,
    setCompletedSentences,
    shadowingCompleted,
    setShadowingCompleted,
    shadowingCompletedRef,
    loadedProgress,
    isStarted,
    setIsStarted,
    lessonsList,
    recentLessonIds,
    listenAgain,
    isListLoading,
    isLessonLoading,
    currentLessonId,
    mediaStoragePath,
    youtubeVideoId,
    setYoutubeVideoId,
    lessonName,
    setLessonName,
    lessonToDelete,
    setLessonToDelete,
    expandedSections,
    setExpandedSections,
    appModeRef,
    completedSentencesRef,
    dictationRunRef,
    transcript,
    handleLoadLesson,
    bumpLessonLoadGeneration,
    handleNewLesson,
    handleRenameLesson,
    handleDeletePermanently,
    handleModeChange: applyAppMode,
  };
}
