import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { emptyRun, type DictationRun } from '@/lib/dictation-run';
import type { AppMode, Sentence } from '@/types';

type Done = Record<number, boolean>;
type ResultsMode = 'dictation' | 'shadowing';

export type ResultsBox = {
  mode: ResultsMode;
  /** Both tabs are done: the box also offers to keep the lesson or move it to trash. */
  complete: boolean;
  /** The dictation result as it was when the box opened. */
  run: DictationRun;
};

const MODES: readonly ResultsMode[] = ['dictation', 'shadowing'];
type Counts = Record<ResultsMode, number>;

/**
 * Opens the results at the moment the last line of a tab is finished, once per visit (Reset
 * makes it ready again). One box only: when both tabs are done it is "Lesson complete".
 * Loading a finished lesson and Undo do not open it: only a step of one line does.
 */
export function useLessonResults({
  lessonId,
  isStarted,
  transcript,
  appMode,
  dictation,
  shadowing,
  dictationRunRef,
}: {
  lessonId: string | null;
  isStarted: boolean;
  transcript: Sentence[];
  appMode: AppMode;
  dictation: Done;
  shadowing: Done;
  dictationRunRef: RefObject<DictationRun>;
}) {
  const [results, setResults] = useState<ResultsBox | null>(null);
  const prevIdRef = useRef<string | null>(null);
  const prevRef = useRef<Counts | null>(null);
  const shownRef = useRef(new Set<ResultsMode>());

  useEffect(() => {
    const total = transcript.length;
    if (lessonId !== prevIdRef.current) {
      prevIdRef.current = lessonId;
      prevRef.current = null;
      shownRef.current.clear();
      setResults(null);
    }
    if (!lessonId || !isStarted || total === 0) {
      prevRef.current = null;
      return;
    }

    const counts: Counts = {
      dictation: transcript.filter((s) => dictation[s.id]).length,
      shadowing: transcript.filter((s) => shadowing[s.id]).length,
    };
    const prev = prevRef.current;
    prevRef.current = counts;
    for (const mode of MODES) {
      if (counts[mode] === 0) shownRef.current.delete(mode);
      const finished = prev !== null && counts[mode] === total && prev[mode] === total - 1;
      if (!finished || mode !== appMode || shownRef.current.has(mode)) continue;
      shownRef.current.add(mode);
      setResults({ mode, complete: MODES.every((m) => counts[m] === total), run: dictationRunRef.current ?? emptyRun() });
    }
  }, [lessonId, appMode, dictation, shadowing, transcript, isStarted, dictationRunRef]);

  /** From More: the results of the open tab, without the choices of a finished lesson. */
  const showResults = useCallback(() => {
    if (appMode === 'listen') return;
    setResults({ mode: appMode, complete: false, run: dictationRunRef.current ?? emptyRun() });
  }, [appMode, dictationRunRef]);
  const closeResults = useCallback(() => setResults(null), []);

  return { results, showResults, closeResults };
}
