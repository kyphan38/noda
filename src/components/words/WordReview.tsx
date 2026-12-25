'use client';

import { useRef, useState } from 'react';

import type { LessonMedia } from '@/components/LineClip';
import { OwnSentenceStep } from '@/components/words/WordSentence';
import { Decide, Remember } from '@/components/words/WordRecall';
import type { StepResult } from '@/components/words/WordParts';
import { dropWord, makeMissingSets, saveWord } from '@/lib/db';
import { afterMiss, afterPass } from '@/lib/vocab/schedule';
import { STEP_LABELS, type ReadyWord } from '@/lib/vocab/types';

/** Today's kept words, one question each: another kind of thinking at every step. */
export function WordReview({ words, media, onDone }: { words: ReadyWord[]; media: Map<string, LessonMedia>; onDone: (right: number) => void }) {
  const [i, setI] = useState(0);
  const right = useRef(0);
  const word = words[i];

  const answered = ({ pass, own }: StepResult) => {
    const now = Date.now();
    const mine = own ? { text: own, where: 'review' as const, at: now } : undefined;
    if (pass) right.current += 1;
    // Saved at the answer, so leaving before Next loses nothing.
    const patch = pass ? afterPass(word, now, mine) : afterMiss(word, now, mine);
    void saveWord(word.id, patch)
      // Questions used up: new ones are ready before it comes back.
      .then(() => makeMissingSets([{ ...word, ...patch }]))
      .catch((e) => console.warn('[vocab] save failed', e));
  };
  const next = () => (i + 1 < words.length ? setI(i + 1) : onDone(right.current));
  const Step = word.step === 0 ? Remember : word.step === 1 ? Decide : OwnSentenceStep;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium text-gray-400">
          {STEP_LABELS[word.step]} <span className="ml-1 text-xs text-gray-500 tabular-nums">{i + 1}/{words.length}</span>
        </h2>
        <button type="button" onClick={() => onDone(right.current)} className="max-md:-m-2.5 max-md:p-2.5 text-xs text-gray-500 hover:text-gray-100">
          Skip
        </button>
      </div>
      <Step
        key={word.id}
        word={word}
        media={media}
        onAnswered={answered}
        onNext={next}
        onDrop={() => {
          void dropWord(word.id).catch(() => {});
          next();
        }}
      />
    </section>
  );
}
