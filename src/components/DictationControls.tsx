import React, { useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { SLOW_FACTOR } from '@/lib/dictation-misses';
import { slowSentenceStore } from '@/lib/lesson-session';
import { Lightbulb } from 'lucide-react';
import { Sentence } from '@/types';
import { normalizeDictationTarget, alignDictationInput } from '@/lib/utils';
import { clozeChange, clozeFill, clozeMask } from '@/lib/cloze';

type DictationKeyTarget = HTMLInputElement | HTMLTextAreaElement;

interface DictationControlsProps {
  sentence: Sentence;
  isActive: boolean;
  dictationInput: string;
  isCompleted: boolean;
  onDictationChange: (sentence: Sentence, value: string, opts?: { silent?: boolean }) => void;
  onDictationKeyDown: (e: React.KeyboardEvent<DictationKeyTarget>, sentence: Sentence) => void;
  onDictationRetry?: (sentence: Sentence) => void;
  isMobile?: boolean;
  /** The line was finished a moment ago by the learner: its full text fades in. */
  justDone?: boolean;
  /** Gaps: only the hard-to-hear words are typed; the others are filled in. */
  gaps?: boolean;
  /** Words you often miss, hidden in gaps too. */
  gapWords?: ReadonlySet<string>;
}

export function DictationControls({
  sentence,
  isActive,
  dictationInput,
  isCompleted,
  onDictationChange,
  onDictationKeyDown,
  isMobile = false,
  justDone = false,
  gaps = false,
  gapWords,
}: DictationControlsProps) {
  const slowId = useSyncExternalStore(slowSentenceStore.subscribe, slowSentenceStore.get, () => null);
  const targetNorm = useMemo(() => normalizeDictationTarget(sentence.text), [sentence.text]);
  const mask = useMemo(() => (gaps ? clozeMask(targetNorm, gapWords) : null), [gaps, targetNorm, gapWords]);
  const aligned = alignDictationInput(dictationInput, targetNorm);
  // In gaps mode the shown words are part of the input, so the field holds them too.
  const inputNorm = mask ? clozeFill(aligned, targetNorm, mask) : aligned;
  const fieldValue = mask ? inputNorm : dictationInput;

  // Keep the saved input equal to what is shown: the hint (Tab) works from the saved input,
  // and a hint that ends the last hidden word must still finish the line.
  useEffect(() => {
    if (mask && isActive && !isCompleted && inputNorm !== aligned) {
      onDictationChange(sentence, inputNorm, { silent: true });
    }
  }, [mask, isActive, isCompleted, inputNorm, aligned, onDictationChange, sentence]);

  // Only characters added since the last render animate (typing forward, a hint, a paste).
  // Backspace and opening a half-typed line change nothing, so nothing moves. CSS does the
  // work; there is no timer and no extra state per key.
  const prevLen = useRef(inputNorm.length);
  const fromIdx = prevLen.current;
  useEffect(() => {
    prevLen.current = inputNorm.length;
  }, [inputNorm.length]);
  const isFresh = (i: number) => isActive && i >= fromIdx && i < inputNorm.length;

  const hiddenRef = useRef<HTMLTextAreaElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const srOnlyRef = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    if (!isActive) return;
    if (isCompleted) {
      srOnlyRef.current?.focus({ preventScroll: true });
    } else if (isMobile) {
      const el = mobileInputRef.current;
      if (el) {
        el.focus({ preventScroll: true });
        const len = el.value.length;
        el.selectionStart = len;
        el.selectionEnd = len;
      }
    } else {
      const el = hiddenRef.current;
      if (el) {
        el.focus({ preventScroll: true });
        const len = el.value.length;
        el.selectionStart = len;
        el.selectionEnd = len;
      }
    }
  }, [isCompleted, isActive, sentence.id, isMobile, gaps]);

  const handleHint = (e: React.MouseEvent) => {
    e.stopPropagation();
    const syntheticEvent = {
      key: 'Tab',
      preventDefault: () => {},
      stopPropagation: () => {},
    } as unknown as React.KeyboardEvent<DictationKeyTarget>;
    onDictationKeyDown(syntheticEvent, sentence);
    if (isMobile) {
      mobileInputRef.current?.focus({ preventScroll: true });
    } else {
      hiddenRef.current?.focus({ preventScroll: true });
    }
  };

  const syncDom = (el: HTMLInputElement | HTMLTextAreaElement, value: string, next: string) => {
    if (value !== next) {
      el.value = next;
      el.selectionStart = next.length;
      el.selectionEnd = next.length;
    }
  };

  const change = (el: HTMLInputElement | HTMLTextAreaElement) => {
    const value = el.value;
    const next = mask ? clozeChange(inputNorm, alignDictationInput(value, targetNorm), targetNorm, mask) : value;
    onDictationChange(sentence, next);
    syncDom(el, value, mask ? next : alignDictationInput(value, targetNorm));
  };

  if (isCompleted) {
    return (
      <div className="flex flex-col">
        {/* The mobile "next sentence" button lives in the row's action column (TranscriptSentence),
            in line with the rewrite and status icons. */}
        <div data-dictation-done className={`${justDone ? 'fade-in ' : ''}font-mono text-[15px] sm:text-base leading-normal tracking-normal min-w-0 whitespace-pre-wrap break-words text-gray-100`}>
          {targetNorm}
        </div>
        {isActive && (
          <input
            ref={srOnlyRef}
            type="text"
            readOnly
            aria-label="Press Enter to continue"
            value={dictationInput}
            onKeyDown={(e) => onDictationKeyDown(e, sentence)}
            onClick={(e) => e.stopPropagation()}
            className="fixed top-0 left-0 w-px h-px opacity-0 overflow-hidden pointer-events-none border-0"
          />
        )}
      </div>
    );
  }

  return (
    <>
      {/* Feedback div */}
      <div
        aria-hidden
        className="font-mono text-[15px] sm:text-base leading-normal tracking-normal min-w-0 cursor-text whitespace-pre-wrap break-words"
        onClick={(e) => {
          if (isActive) {
            e.stopPropagation();
            if (isMobile) {
              mobileInputRef.current?.focus();
            } else {
              hiddenRef.current?.focus();
            }
          }
        }}
      >
        {(() => {
          const words = targetNorm.split(' ');
          let gi = 0; // global character index
          return words.map((word, wIdx) => {
            const wordStart = gi;
            // Filled-in words (gaps mode) are dimmer than what you typed, and do not animate.
            const given = !!mask && !mask[wIdx];
            const wordChars = word.split('').map((ch, ci) => {
              const i = wordStart + ci;
              const typed = i < inputNorm.length ? inputNorm[i] : undefined;
              return (
                <React.Fragment key={i}>
                  {isActive && i === inputNorm.length && (
                    <span
                      aria-hidden
                      data-caret
                      className="dictation-caret border-l border-gray-100"
                    />
                  )}
                  {/* A key per state: when a star becomes a letter React mounts a new span,
                      so its animation runs once. */}
                  {typed === undefined ? (
                    <span key={`${i}-empty`} data-char="empty" className={given ? 'text-gray-400' : 'text-gray-500'}>{given ? ch : '*'}</span>
                  ) : typed === ch ? (
                    <span
                      key={`${i}-ok`}
                      data-char="correct"
                      className={given ? 'text-gray-400' : `text-gray-100${isFresh(i) ? ' char-in' : ''}`}
                    >
                      {ch}
                    </span>
                  ) : (
                    <span
                      key={`${i}-bad`}
                      data-char="wrong"
                      className={`text-gray-500 line-through${isFresh(i) ? ' char-wrong' : ''}`}
                    >
                      {typed}
                    </span>
                  )}
                </React.Fragment>
              );
            });
            gi = wordStart + word.length;

            // Space separator between words
            let spaceEl: React.ReactNode = null;
            if (wIdx < words.length - 1) {
              const spaceIdx = gi;
              const spaceTyped = spaceIdx < inputNorm.length ? inputNorm[spaceIdx] : undefined;
              spaceEl = (
                <React.Fragment key={`sp-${spaceIdx}`}>
                  {isActive && spaceIdx === inputNorm.length && (
                    <span
                      aria-hidden
                      data-caret
                      className="dictation-caret border-l border-gray-100"
                    />
                  )}
                  {spaceTyped === undefined ? (
                    <span key="empty" data-char="empty" className="text-gray-500">{' '}</span>
                  ) : spaceTyped === ' ' ? (
                    <span key="ok" data-char="correct" className="text-gray-100">{' '}</span>
                  ) : (
                    <span
                      key="bad"
                      data-char="wrong"
                      className={`rounded-sm bg-gray-700 text-gray-500${isFresh(spaceIdx) ? ' char-wrong' : ''}`}
                    >
                      {'\u00a0'}
                    </span>
                  )}
                </React.Fragment>
              );
              gi++; // advance past the space
            }

            return (
              <React.Fragment key={wIdx}>
                <span className="whitespace-nowrap">{wordChars}</span>
                {spaceEl}
              </React.Fragment>
            );
          });
        })()}
        {isActive && inputNorm.length >= targetNorm.length && targetNorm.length > 0 && (
          <span
            aria-hidden
            data-caret
            className="dictation-caret border-l border-gray-100"
          />
        )}
        {isActive && slowId === sentence.id && (
          <span className="ml-2 font-sans text-xs text-gray-500" title="Hard sentence: replays are slower">
            {SLOW_FACTOR}x
          </span>
        )}
      </div>

      {/* Mobile: visible inline input + touch actions */}
      {isActive && isMobile && (
        // The row's three icon slots (TranscriptSentence) are empty while the line is typed: run under
        // them, or the box is too narrow to read on a phone.
        <div className="relative -mr-[8.5rem] mt-1 flex items-center gap-2 sm:mr-0" onClick={(e) => e.stopPropagation()}>
          <input
            ref={mobileInputRef}
            data-dictation-input
            type="text"
            inputMode="text"
            value={fieldValue}
            onChange={(e) => change(e.target)}
            onKeyDown={(e) => onDictationKeyDown(e, sentence)}
            className="flex-1 min-w-0 bg-gray-800/60 border border-gray-700 focus:border-gray-500 rounded-lg px-3 py-2 text-sm text-gray-100 font-mono outline-none"
            placeholder="Type what you hear…"
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
          />
          <button
            type="button"
            data-dictation-hint
            title="Hint - fill next character"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleHint}
            className="shrink-0 h-10 w-10 flex items-center justify-center rounded-lg border border-gray-700 bg-gray-800/60 text-gray-100 active:bg-gray-700"
          >
            <Lightbulb className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Desktop: hidden off-screen textarea */}
      {isActive && !isMobile && (
        <textarea
          ref={hiddenRef}
          data-dictation-input
          value={fieldValue}
          onChange={(e) => change(e.target)}
          onKeyDown={(e) => onDictationKeyDown(e, sentence)}
          onClick={(e) => e.stopPropagation()}
          className="fixed top-0 left-0 w-px h-px opacity-0 overflow-hidden pointer-events-none border-0"
          aria-label="Type what you hear"
          autoComplete="off"
          spellCheck={false}
        />
      )}
    </>
  );
}
