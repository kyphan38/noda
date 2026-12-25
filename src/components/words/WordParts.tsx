'use client';

import { useRef, useState, type ReactNode } from 'react';

import { canPlayLines, LineClip, type LessonMedia } from '@/components/LineClip';
import type { ClipHandle } from '@/components/YoutubeClip';
import { Button } from '@/components/ui/button';
import { askDrop } from '@/lib/vocab/schedule';
import type { ReadyWord } from '@/lib/vocab/types';

export type StepResult = { pass: boolean; own?: string };
export type StepProps = { word: ReadyWord; media: Map<string, LessonMedia>; onAnswered: (r: StepResult) => void; onNext: () => void; onDrop: () => void };

/** A small label over a line of text. */
export function Note({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-xs text-gray-500">{label}</p>
      <div className="text-sm text-gray-100">{children}</div>
    </div>
  );
}

/** The line of the lesson where the word was met. It plays when you ask, never before. */
export function SourceLine({ word, media }: { word: ReadyWord; media: Map<string, LessonMedia> }) {
  const [open, setOpen] = useState(false);
  const clip = useRef<ClipHandle | null>(null);
  const lesson = media.get(word.lessonId ?? '');
  const playable = canPlayLines(lesson) && word.start !== undefined && word.end !== undefined;
  if (!word.sentence) return null;
  return (
    <Note label="Where you met it">
      <p>{word.sentence}</p>
      {playable && open && <LineClip ref={clip} lesson={lesson} start={word.start!} end={word.end!} />}
      {playable && (
        <button type="button" onClick={() => (open ? clip.current?.play() : setOpen(true))} className="text-sm text-gray-400 hover:text-gray-100 max-md:py-2">
          {open ? 'Play again' : 'Hear the line'}
        </button>
      )}
    </Note>
  );
}

/** After the answer: go on; after many misses, also a way out. */
export function NextBar({ word, missed, onNext, onDrop }: { word: ReadyWord; missed: boolean; onNext: () => void; onDrop: () => void }) {
  const hard = missed && askDrop(word.misses + 1);
  return (
    <div className="space-y-3 pt-1">
      {hard && (
        <p className="flex items-center justify-between gap-3 text-sm text-gray-400">
          This one stays hard. Is it worth keeping?
          <Button variant="quiet" size="sm" className="max-md:h-9" onClick={onDrop}>
            Drop it
          </Button>
        </p>
      )}
      <Button size="lg" className="w-full" autoFocus onClick={onNext}>
        Next
      </Button>
    </div>
  );
}

export const wordField =
  'w-full rounded-lg border border-gray-700 bg-transparent px-3 py-2.5 text-base text-gray-100 placeholder:text-gray-500 focus:border-gray-500 focus:outline-none';
