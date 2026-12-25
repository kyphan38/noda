'use client';

import { Fragment, useRef, useState } from 'react';
import Link from 'next/link';

import type { MissRow } from '@/lib/dictation-misses';
import { canPlayLines, LineClip, type LessonMedia } from '@/components/LineClip';
import type { ClipHandle } from '@/components/YoutubeClip';
import { Button } from '@/components/ui/button';
import { buildItemSearchString } from '@/lib/item-url';
import type { ReviewResult } from '@/lib/miss-schedule';
import { checkParagraph, type ParagraphCheck } from '@/lib/paragraph-dictation';
import { normalizeDictationTarget } from '@/lib/utils';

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
  const clipRef = useRef<ClipHandle | null>(null);
  const [text, setText] = useState('');
  const [shown, setShown] = useState(false);
  /** The last wrong try, word by word. */
  const [wrong, setWrong] = useState<ParagraphCheck | null>(null);
  const [helped, setHelped] = useState(false);

  const play = () => clipRef.current?.play();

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
      {canPlayLines(lesson) ? (
        <>
          <p className="text-sm text-gray-400">You got this line wrong in Dictation. Listen, then write the whole line.</p>
          <LineClip ref={clipRef} lesson={lesson} start={row.start} end={row.end} />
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
              placeholder="Type what you hear"
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              className="w-full rounded-lg border border-gray-700 bg-gray-800/60 px-3 py-2 font-mono text-sm text-gray-100 outline-none focus:border-gray-500"
            />
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <Button type="submit" className="px-3">
                Check
              </Button>
              <button type="button" onClick={play} className="text-gray-400 hover:text-gray-100">
                play again<span className="hidden text-xs text-gray-500 md:inline"> (Control)</span>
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
      <span className="block text-xs text-gray-500">Not yet. The gaps are the words you missed: listen again and fix your line.</span>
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
