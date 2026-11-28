'use client';

import { TranslationText } from './TranscriptSentence';
import type { TranslationLine } from '@/lib/translate';
import type { Sentence } from '@/types';

/** Focus mode's one caption: the sentence playing, with its Vietnamese line when opened. */
export function FocusCaption({
  sentence,
  hideCaptions,
  translation,
}: {
  sentence: Sentence | undefined;
  hideCaptions?: boolean;
  translation?: TranslationLine;
}) {
  return (
    <div
      className="shrink-0 rounded-2xl border border-gray-800 bg-gray-900 px-4 py-4 sm:px-6 sm:py-5 flex flex-col items-center justify-center gap-1 min-h-[64px] text-center transition-all duration-200"
      aria-live="polite"
    >
      <p
        className={`font-sans text-base sm:text-lg leading-relaxed ${
          hideCaptions ? 'invisible select-none' : 'text-gray-50 font-medium'
        }`}
      >
        {sentence ? sentence.text : ''}
      </p>
      {translation && <TranslationText line={translation} />}
    </div>
  );
}
