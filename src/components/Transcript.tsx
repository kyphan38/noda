'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { ParagraphDictation } from './ParagraphDictation';
import { endSlowNow, openWordStore } from '@/lib/lesson-session';
import { Sentence, AppMode, DictationInputs, CompletedSentences } from '@/types';
import { usePracticeWay } from '@/hooks/usePracticeWay';
import { MemoTranscriptSentence } from './TranscriptSentence';
import { personalWords } from '@/lib/cloze';
import { getMissedWordCounts } from '@/lib/db/missed-words';
import type { TranslationLine } from '@/lib/translate';

interface TranscriptProps {
  transcript: Sentence[];
  currentTime: number;
  appMode: AppMode;
  hideCaptions?: boolean;
  dictationInputs: DictationInputs;
  completedSentences: CompletedSentences;
  /** Sentences shadowed (Enter pressed past them) in the Shadowing tab. */
  shadowingCompleted: CompletedSentences;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  onSentenceClick: (sentence: Sentence) => void;
  onDictationChange: (sentence: Sentence, value: string, opts?: { silent?: boolean }) => void;
  onDictationKeyDown: (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>, sentence: Sentence) => void;
  onDictationRetry: (sentence: Sentence) => void;
  isMobile?: boolean;
  /** The sentence whose shadowing-pattern panel is open, to outline its row. The panel is
   *  opened from the player's AI button, not from the rows. */
  activeShadowingSentenceId: number | null;
  isShadowingPanelOpen: boolean;
  /** Rows whose Vietnamese translation is shown (opened from the player's VI button). */
  translations: ReadonlyMap<number, TranslationLine>;
}

export function Transcript({
  transcript,
  currentTime,
  appMode,
  hideCaptions,
  dictationInputs,
  completedSentences,
  shadowingCompleted,
  scrollContainerRef,
  onSentenceClick,
  onDictationChange,
  onDictationKeyDown,
  onDictationRetry,
  isMobile = false,
  activeShadowingSentenceId,
  isShadowingPanelOpen,
  translations,
}: TranscriptProps) {
  const way = usePracticeWay(appMode);
  // Words you often miss, also hidden in gaps. Read each time gaps opens, then fixed, so
  // the gaps do not move while you type.
  const [yourWords, setYourWords] = useState<ReadonlySet<string>>(NO_WORDS);
  const gaps = way === 'gaps';
  useEffect(() => {
    if (!gaps) return;
    let alive = true;
    getMissedWordCounts()
      .then((c) => alive && setYourWords(personalWords(c)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [gaps]);
  // A hard sentence plays slower only in Dictation.
  useEffect(() => {
    if (appMode !== 'dictation') endSlowNow();
    // A word card belongs to the tab it was opened in.
    openWordStore.set(null);
  }, [appMode]);

  return (
    <div className="h-full min-h-0 bg-gray-900 rounded-xl border border-gray-800 overflow-hidden flex flex-col">
      <div
        ref={scrollContainerRef}
        className="scroll-quiet flex-1 overflow-y-auto overflow-x-hidden overscroll-x-none scroll-smooth p-2 md:p-3"
      >
        {way === 'paragraph' ? (
          <ParagraphDictation transcript={transcript} />
        ) : transcript.map((sentence, index) => {
          const isActive = currentTime >= sentence.start && currentTime < sentence.end;
          const isPast = currentTime >= sentence.end;

          return (
            <MemoTranscriptSentence
              key={sentence.id}
              sentence={sentence}
              index={index}
              isActive={isActive}
              isPast={isPast}
              appMode={appMode}
              hideCaptions={!!hideCaptions && appMode !== 'dictation'}
              dictationInput={dictationInputs[sentence.id] || ''}
              isCompleted={
                appMode === 'dictation'
                  ? !!completedSentences[sentence.id]
                  : appMode === 'shadowing' && !!shadowingCompleted[sentence.id]
              }
              onSentenceClick={onSentenceClick}
              onDictationChange={onDictationChange}
              onDictationKeyDown={onDictationKeyDown}
              onDictationRetry={onDictationRetry}
              isMobile={isMobile}
              isShadowingOpen={isShadowingPanelOpen && activeShadowingSentenceId === sentence.id}
              gaps={gaps}
              gapWords={yourWords}
              translation={translations.get(sentence.id)}
            />
          );
        })}
      </div>
    </div>
  );
}

const NO_WORDS: ReadonlySet<string> = new Set();
