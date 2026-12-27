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

const word = 'min-h-11 text-gray-400 hover:text-gray-100';

/** Hear one missed line from its lesson and write it again. The caller saves when it comes back (miss-schedule.ts). */
export function MissPractice({
  row,
  lesson,
  onNext,
  onRight,
}: {
  row: MissRow;
  lesson: LessonMedia | undefined;
  /** Leave this line for later. Not there in a list, where the row closes it. */
  onNext?: () => void;
  /** Written right: 'clean' at the first try, 'helped' after a wrong check or after seeing the text. */
  onRight: (result: ReviewResult) => void;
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
    <div className="space-y-4">
      {canPlayLines(lesson) ? (
        <>
          <LineClip ref={clipRef} lesson={lesson} start={row.start} end={row.end} />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              check();
            }}
            className="space-y-3"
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
              className="h-12 w-full rounded-lg border border-gray-800 bg-transparent px-3 text-base text-gray-100 outline-none placeholder:text-gray-600 focus:border-gray-500"
            />
            <Button type="submit" size="main">
              Check
            </Button>
            <div className="flex flex-wrap items-center gap-x-5 text-sm">
              <button type="button" onClick={play} className={word}>
                Play again<span className="hidden text-xs text-gray-500 md:inline"> (Control)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShown(true);
                  setHelped(true);
                }}
                className={word}
              >
                Show text
              </button>
              {onNext && (
                <button type="button" onClick={onNext} className={word}>
                  Next line
                </button>
              )}
            </div>
          </form>
          {shown ? <p className="text-[15px] text-gray-100">{row.text}</p> : wrong && <WrongWords check={wrong} />}
        </>
      ) : (
        <p className="text-sm text-gray-400">
          This line cannot play here.{' '}
          <Link href={lessonHref} className="text-gray-100 hover:text-white">
            Open it
          </Link>{' '}
          and use Dictation.
          {onNext && (
            <button type="button" onClick={onNext} className={`${word} block`}>
              Next line
            </button>
          )}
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
