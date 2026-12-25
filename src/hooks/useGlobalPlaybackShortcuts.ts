import { useEffect, type KeyboardEvent as ReactKeyboardEvent, type MutableRefObject, type RefObject } from 'react';
import type { AppMode, CompletedSentences, Sentence } from '@/types';
import { enterAction } from '@/lib/enter-key';
import { ARROW_SKIP_SECONDS, LESSON_MODES, SENTENCE_PRE_ROLL_SECONDS } from '@/constants';

type ModeChange = (mode: AppMode) => void | Promise<void>;

export function useGlobalPlaybackShortcuts(
  selectedItemType: 'lesson' | undefined,
  appMode: AppMode,
  toggleHideCaptions: (() => void) | undefined,
  handleModeChange: ModeChange,
  togglePlayPause: () => void,
  cycleRepeatCount: () => void,
  loopTimeoutRef: MutableRefObject<ReturnType<typeof setTimeout> | null>,
  isLoopDelayingRef: MutableRefObject<boolean>,
  audioRef: RefObject<HTMLMediaElement | null>,
  activeSentenceRef: MutableRefObject<Sentence | null>,
  replayOnceRef: MutableRefObject<{ sentenceId: number; end: number } | null>,
  onShadowingNext: () => void,
  transcriptRef: MutableRefObject<Sentence[]>,
  userSeekTargetRef: MutableRefObject<number | null>,
  completedSentencesRef: MutableRefObject<CompletedSentences>,
  onDictationKeyDown: (e: ReactKeyboardEvent<HTMLInputElement>, sentence: Sentence) => void,
  onSeek: (time: number) => void,
  setCurrentTime: (time: number) => void,
  sentencePlayCountRef: MutableRefObject<number>
) {
  useEffect(() => {
    const resolveActiveSentence = (): Sentence | null => {
      if (activeSentenceRef.current) return activeSentenceRef.current;
      const media = audioRef.current;
      if (!media || !Number.isFinite(media.currentTime)) return null;
      return transcriptRef.current.find((s) => media.currentTime >= s.start && media.currentTime < s.end) ?? null;
    };

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) {
        return;
      }
      if (t instanceof HTMLElement && t.isContentEditable) {
        return;
      }
      const ae = document.activeElement;
      if (ae instanceof HTMLInputElement || ae instanceof HTMLTextAreaElement) {
        return;
      }
      if (ae instanceof HTMLElement && ae.isContentEditable) {
        return;
      }
      // An open modal owns the keyboard: Space, Enter and Control must not drive playback behind it.
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) {
        return;
      }

      if (
        e.code === 'KeyH' &&
        selectedItemType === 'lesson' &&
        appMode !== 'dictation' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        e.preventDefault();
        toggleHideCaptions?.();
        return;
      }

      if (selectedItemType === 'lesson' && (e.metaKey || e.ctrlKey) && !e.shiftKey) {
        const tab = LESSON_MODES[Number(e.key) - 1];
        if (tab) {
          e.preventDefault();
          void handleModeChange(tab.mode);
          return;
        }
      }

      // Browser keys (⌘R reload, ⌘L address bar, ⌘← back) stay the browser's. The Control key alone still replays.
      if (e.metaKey || e.altKey || (e.ctrlKey && e.key !== 'Control')) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayPause();
      } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault();
        const media = audioRef.current;
        if (media && Number.isFinite(media.currentTime)) {
          const delta = e.code === 'ArrowLeft' ? -ARROW_SKIP_SECONDS : ARROW_SKIP_SECONDS;
          const maxTime = Number.isFinite(media.duration) ? media.duration : Infinity;
          onSeek(Math.min(Math.max(0, media.currentTime + delta), maxTime));
        }
      } else if (e.code === 'KeyL' || e.code === 'KeyR') {
        e.preventDefault();
        cycleRepeatCount();
      } else if (e.key === 'Enter' && selectedItemType === 'lesson') {
        const active = resolveActiveSentence();
        const action = enterAction(appMode, !!active, !!active && !!completedSentencesRef.current[active.id]);
        if (!action) return;
        // Also stops a focused button (Play, VI) from being clicked by Enter.
        e.preventDefault();
        if (action === 'shadowing-next') {
          onShadowingNext();
        } else if (action === 'dictation-next' && active) {
          const enter = { key: 'Enter', preventDefault: () => {}, stopPropagation: () => {} };
          onDictationKeyDown(enter as unknown as ReactKeyboardEvent<HTMLInputElement>, active);
        } else {
          document.querySelector<HTMLElement>('[data-index][data-active] textarea, [data-index][data-active] [data-dictation-input]')?.focus();
        }
      } else if (e.key === 'Control') {
        e.preventDefault();
        if (loopTimeoutRef.current) {
          clearTimeout(loopTimeoutRef.current);
          loopTimeoutRef.current = null;
        }
        isLoopDelayingRef.current = false;
        sentencePlayCountRef.current = 0;
        const active = resolveActiveSentence();
        if (audioRef.current && active) {
          activeSentenceRef.current = active;
          if (appMode === 'dictation') {
            replayOnceRef.current = { sentenceId: active.id, end: active.end };
          }
          const preRoll = appMode === 'dictation' ? 0 : SENTENCE_PRE_ROLL_SECONDS;
          // Same clamp as handleSentenceClick in useDictationHandlers: the pre-roll lead-in
          // must never land inside the PREVIOUS sentence's own cue window, or the
          // playback loop will resolve "current sentence" as the previous one and
          // immediately re-trigger its pause-at-end behavior.
          const tr = transcriptRef.current;
          const idx = tr.findIndex((s) => s.id === active.id);
          const prevSentence = idx > 0 ? tr[idx - 1] : null;
          const minSeekTarget = prevSentence ? prevSentence.end : 0;
          const seekTarget = Math.max(minSeekTarget, active.start - preRoll);
          userSeekTargetRef.current = active.id;
          audioRef.current.currentTime = seekTarget;
          setCurrentTime(active.start);
          audioRef.current.play().catch(() => {});
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [
    togglePlayPause,
    cycleRepeatCount,
    loopTimeoutRef,
    isLoopDelayingRef,
    audioRef,
    selectedItemType,
    appMode,
    toggleHideCaptions,
    handleModeChange,
    activeSentenceRef,
    replayOnceRef,
    onShadowingNext,
    transcriptRef,
    userSeekTargetRef,
    completedSentencesRef,
    onDictationKeyDown,
    onSeek,
    setCurrentTime,
    sentencePlayCountRef,
  ]);
}
