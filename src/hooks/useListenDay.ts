import { useEffect, useRef } from 'react';
import { markPracticed } from '@/lib/db';

/** Playing this long, or finishing this many lines, counts as listening practice for today. */
const PLAY_SECONDS = 60;
const LINES = 3;

/** Counts a lesson as today's listening once it was really used, not just opened. */
export function useListenDay(lessonId: string | null, ready: boolean, isPlaying: boolean, linesDone: number) {
  const seconds = useRef(0);
  const base = useRef<number | null>(null);

  useEffect(() => {
    seconds.current = 0;
    base.current = null;
  }, [lessonId]);

  useEffect(() => {
    if (!lessonId || !ready || !isPlaying) return;
    const t = setInterval(() => {
      seconds.current += 1;
      if (seconds.current >= PLAY_SECONDS) markPracticed('listen', lessonId);
    }, 1000);
    return () => clearInterval(t);
  }, [lessonId, ready, isPlaying]);

  useEffect(() => {
    if (!lessonId || !ready) return;
    // A reset lowers the count: start again from there.
    if (base.current === null || linesDone < base.current) base.current = linesDone;
    if (linesDone - base.current >= LINES) markPracticed('listen', lessonId);
  }, [lessonId, ready, linesDone]);
}
