'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import Link from 'next/link';

import type { MissRow } from '@/lib/dictation-misses';
import { YoutubeClip, type ClipHandle } from '@/components/YoutubeClip';
import { buildItemSearchString } from '@/lib/item-url';
import type { ReviewResult } from '@/lib/miss-schedule';
import { checkParagraph, type ParagraphCheck } from '@/lib/paragraph-dictation';
import { normalizeDictationTarget } from '@/lib/utils';

export type LessonMedia = { name: string; url: string | null; youtube: boolean; videoId: string | null };

/** A lesson whose lines can play here: an uploaded file, or a YouTube video. */
export const canPlayLines = (l: LessonMedia | undefined) => !!(l && (l.youtube ? l.videoId : l.url));

/** Hear one missed line from its lesson and write it again. The caller saves when it comes back (miss-schedule.ts). */
export function MissPractice({
  row,
  lesson,
  onClose,
  onRight,
  closeLabel = 'close',
}: {
  row: MissRow;
  lesson: LessonMedia | undefined;
  onClose: () => void;
  /** Written right: 'clean' at the first try, 'helped' after a wrong check or after seeing the text. */
  onRight: (result: ReviewResult) => void;
  closeLabel?: string;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const clipRef = useRef<ClipHandle | null>(null);
  const videoId = lesson?.youtube ? lesson.videoId : null;
  const audioUrl = lesson && !lesson.youtube ? lesson.url : null;
  const [text, setText] = useState('');
  const [shown, setShown] = useState(false);
  /** The last wrong try, word by word. */
  const [wrong, setWrong] = useState<ParagraphCheck | null>(null);
  const [helped, setHelped] = useState(false);

  const play = () => {
    if (videoId) return clipRef.current?.play();
    const a = audioRef.current;
    if (!a) return;
    a.currentTime = row.start;
    void a.play().catch(() => {});
  };

  // Stop at the end of the sentence.
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onTime = () => {
      if (a.currentTime >= row.end) a.pause();
    };
    a.addEventListener('timeupdate', onTime);
    return () => a.removeEventListener('timeupdate', onTime);
  }, [row.end]);

  const check = () => {
    const letters = (s: string) => normalizeDictationTarget(s).replace(/ /g, '');
    if (!letters(text)) return;
    if (letters(text) === letters(row.text)) return onRight(helped ? 'helped' : 'clean');
    setWrong(checkParagraph(text, row.text));
    setHelped(true);
  };

  const lessonHref = `/?${buildItemSearchString({ id: row.lessonId, name: lesson?.name ?? row.lessonName })}`;

  return (
    <div className="space-y-3 px-4 py-3">
      <div className="flex items-baseline gap-3">
        <span className="min-w-0 flex-1 truncate text-sm text-gray-300">{lesson?.name ?? row.lessonName}</span>
        <button type="button" onClick={onClose} className="shrink-0 max-md:-m-2.5 max-md:p-2.5 text-xs text-gray-500 hover:text-gray-100">
          {closeLabel}
        </button>
      </div>
      {videoId || audioUrl ? (
        <>
          {videoId ? (
            <YoutubeClip ref={clipRef} videoId={videoId} start={row.start} end={row.end} />
          ) : (
            <audio ref={audioRef} src={audioUrl ?? undefined} preload="auto" onLoadedMetadata={play} />
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              check();
            }}
            className="space-y-2"
          >
            <input
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                // Same key as Dictation: Control plays the line again.
                if (e.key === 'Control') {
                  e.preventDefault();
                  play();
                }
              }}
              placeholder="Type what you hear. Control plays it again."
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              className="w-full rounded-lg border border-gray-700 bg-gray-800/60 px-3 py-2 font-mono text-sm text-gray-100 outline-none focus:border-gray-500"
            />
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <button type="submit" className="rounded-lg bg-gray-100 px-3 py-1.5 font-medium text-gray-900 hover:bg-white">
                Check
              </button>
              <button type="button" onClick={play} className="text-gray-400 hover:text-gray-100">
                play again
              </button>
              <button type="button" onClick={() => {
                  setShown(true);
                  setHelped(true);
                }} className="text-gray-400 hover:text-gray-100">
                show text
              </button>
            </div>
          </form>
          {shown ? <p className="text-sm text-gray-300">{row.text}</p> : wrong && <WrongWords check={wrong} />}
        </>
      ) : (
        <p className="text-sm text-gray-400">
          This line cannot play here.{' '}
          <Link href={lessonHref} className="text-gray-100 hover:text-white">
            Open it
          </Link>{' '}
          and use Dictation.
        </p>
      )}
    </div>
  );
}

/** The line with the words you got right; a missed word stays a blank, so you still have to hear it. */
function WrongWords({ check }: { check: ParagraphCheck }) {
  return (
    <p role="status" className="text-sm leading-relaxed text-gray-300">
      {check.marks.map((m, i) => (
        <Fragment key={i}>
          {m.ok ? (
            m.word
          ) : (
            <span aria-label="missed word" className="rounded-sm bg-gray-700 px-1 font-mono text-gray-300">
              {m.word.replace(/[\p{L}\p{N}]/gu, '_')}
            </span>
          )}{' '}
        </Fragment>
      ))}
      {/* A swapped word is already a blank above; this is for a line with every word plus more. */}
      {check.right === check.total && check.extra > 0 && (
        <span className="text-xs text-gray-500">
          {check.extra} extra {check.extra === 1 ? 'word' : 'words'}
        </span>
      )}
    </p>
  );
}
