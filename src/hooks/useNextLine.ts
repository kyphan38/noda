import { useCallback, type KeyboardEvent, type RefObject } from 'react';

import { findActiveTranscriptIndex } from '@/lib/transcript-scroll';
import type { AppMode, CompletedSentences, Sentence } from '@/types';

/** "Next" (the button and Enter): the next line, in the way of the open tab. */
export function useNextLine({
  appModeRef,
  mediaRef,
  transcriptRef,
  activeSentenceRef,
  completedSentencesRef,
  playLine,
  onShadowingNext,
  onDictationKeyDown,
}: {
  appModeRef: RefObject<AppMode>;
  mediaRef: RefObject<HTMLMediaElement | null>;
  transcriptRef: RefObject<Sentence[]>;
  activeSentenceRef: RefObject<Sentence | null>;
  completedSentencesRef: RefObject<CompletedSentences>;
  playLine: (sentence: Sentence) => void;
  onShadowingNext: () => void;
  onDictationKeyDown: (e: KeyboardEvent<HTMLInputElement>, sentence: Sentence) => void;
}) {
  return useCallback(() => {
    if (appModeRef.current === 'shadowing') return onShadowingNext();
    const lines = transcriptRef.current;
    const time = mediaRef.current?.currentTime ?? 0;
    const active = activeSentenceRef.current ?? lines[findActiveTranscriptIndex(time, lines)];
    if (!active) return;
    if (appModeRef.current === 'dictation') {
      if (!completedSentencesRef.current[active.id]) return;
      const enter = { key: 'Enter', preventDefault: () => {}, stopPropagation: () => {} };
      onDictationKeyDown(enter as unknown as KeyboardEvent<HTMLInputElement>, active);
      return;
    }
    // Before a line has started (the intro), the next one is that line.
    const next = time < active.start - 0.2 ? active : lines[lines.findIndex((s) => s.id === active.id) + 1];
    if (next) playLine(next);
  }, [appModeRef, mediaRef, transcriptRef, activeSentenceRef, completedSentencesRef, playLine, onShadowingNext, onDictationKeyDown]);
}
