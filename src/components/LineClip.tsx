'use client';

import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';

import { YoutubeClip, type ClipHandle } from '@/components/YoutubeClip';

export type LessonMedia = { name: string; url: string | null; youtube: boolean; videoId: string | null };

/** A lesson whose lines can play here: an uploaded file, or a YouTube video. */
export const canPlayLines = (l: LessonMedia | undefined): l is LessonMedia => !!(l && (l.youtube ? l.videoId : l.url));

/** One line of a lesson: plays once when it is ready, and again with `play()` (through `ref`). */
export function LineClip({ lesson, start, end, ref }: { lesson: LessonMedia; start: number; end: number; ref?: Ref<ClipHandle> }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const clipRef = useRef<ClipHandle | null>(null);

  const play = () => {
    if (lesson.youtube) return clipRef.current?.play();
    const a = audioRef.current;
    if (!a) return;
    a.currentTime = start;
    void a.play().catch(() => {});
  };
  useImperativeHandle(ref, () => ({ play }));

  // Stop at the end of the sentence.
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onTime = () => {
      if (a.currentTime >= end) a.pause();
    };
    a.addEventListener('timeupdate', onTime);
    return () => a.removeEventListener('timeupdate', onTime);
  }, [end]);

  if (lesson.youtube) return lesson.videoId ? <YoutubeClip ref={clipRef} videoId={lesson.videoId} start={start} end={end} /> : null;
  return <audio ref={audioRef} src={lesson.url ?? undefined} preload="auto" onLoadedMetadata={play} />;
}
