'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Player } from './Player';
import { Transcript } from './Transcript';
import { VideoPane } from './VideoPane';
import type { ShadowingMediaSource } from '@/lib/shadowingAnalysis';
import { YouTubeStage } from './YouTubeStage';
import { ShadowingDockArea } from './ShadowingDockArea';
import { SpeakingCheckModal } from './SpeakingCheckModal';
import { ResumePrompt } from './ResumePrompt';
import { FocusCaption } from './FocusCaption';
import { LineButtons } from './LineButtons';
import { isLineByLine } from '@/lib/practice-way';
import { usePracticeWay } from '@/hooks/usePracticeWay';
import type { ResumeTarget } from '@/lib/progress';
import type { PlaybackClock } from '@/lib/playbackClock';
import {
  LessonItem,
  AppMode,
  RepeatCount,
  Sentence,
  DictationInputs,
  CompletedSentences,
} from '@/types';
import { findActiveTranscriptIndex } from '@/lib/transcript-scroll';
import { useShadowingAiPanel } from '@/hooks/useShadowingAiPanel';
import { useSentenceTranslations } from '@/hooks/useSentenceTranslations';
import { useLessonMediaStatus } from '@/hooks/useLessonMediaStatus';
import { useBackgroundMusic } from '@/hooks/useBackgroundMusic';
import { useNavFocus } from '@/hooks/useNavFocus';
import { cn } from '@/lib/utils';

const MemoPlayer = React.memo(Player);
const MemoTranscript = React.memo(Transcript);

interface LessonViewProps {
  lesson: LessonItem;
  /** Current lesson id + Firebase Storage media path, for the shadowing-pattern Cloud Function. */
  lessonId: string | null;
  mediaStoragePath: string | null;
  /** Set for lessons played from YouTube. */
  youtubeVideoId?: string | null;
  mode: AppMode;
  isPlaying: boolean;
  duration: number;
  currentTime: number;
  /** Frame-accurate playback time for the player's seek bar. */
  clock: PlaybackClock;
  playbackRate: number;
  repeatCount: RepeatCount;
  onPlayPause: () => void;
  onSeek: (time: number) => void;
  onSpeedChange: (speed: number) => void;
  onRepeatCountChange: (count: RepeatCount) => void;
  hideCaptions?: boolean;
  onToggleHideCaptions?: () => void;
  transcript: Sentence[];
  dictationInputs: DictationInputs;
  completedSentences: CompletedSentences;
  shadowingCompleted: CompletedSentences;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  onSentenceClick: (sentence: Sentence) => void;
  onDictationChange: (sentence: Sentence, value: string, opts?: { silent?: boolean }) => void;
  onDictationKeyDown: (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>, sentence: Sentence) => void;
  onDictationRetry: (sentence: Sentence) => void;
  /** Shadowing: mark the active line done and play the next one (tap version of Enter). */
  onNextLine: () => void;
  mediaRef: React.RefObject<HTMLMediaElement | null>;
  mediaURL: string | null;
  isMobile: boolean;
  setDuration: (d: number) => void;
  setIsPlaying: (v: boolean) => void;
  onMediaError?: (e: React.SyntheticEvent<HTMLMediaElement>) => void;
  /** Notified whenever Focus Mode (single-line expanded video view) becomes active/inactive, so the page shell can widen to make room. */
  onFocusModeChange?: (active: boolean) => void;
  /** Saved spot to offer as "Continue", or null. */
  resumeTarget?: ResumeTarget | null;
  onResume?: () => void;
  onDismissResume?: () => void;
  /** Notified whenever the Shadowing Pattern analysis panel (side panel / bottom sheet) opens/closes, so the page shell can widen a bit to make room for the split. */
  onShadowingPanelOpenChange?: (open: boolean) => void;
}

export function LessonView({
  lesson,
  lessonId,
  mediaStoragePath,
  youtubeVideoId = null,
  mode,
  isPlaying,
  duration,
  currentTime,
  clock,
  playbackRate,
  repeatCount,
  onPlayPause,
  onSeek,
  onSpeedChange,
  onRepeatCountChange,
  transcript,
  dictationInputs,
  completedSentences,
  shadowingCompleted,
  scrollContainerRef,
  onSentenceClick,
  onDictationChange,
  onDictationKeyDown,
  onDictationRetry,
  onNextLine,
  hideCaptions,
  onToggleHideCaptions,
  mediaRef,
  mediaURL,
  isMobile,
  setDuration,
  setIsPlaying,
  onMediaError,
  onFocusModeChange,
  resumeTarget,
  onResume,
  onDismissResume,
  onShadowingPanelOpenChange,
}: LessonViewProps) {
  useNavFocus();
  const [videoHidden, setVideoHidden] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  /** True once the YouTube player holds mediaRef; effects that read the ref rerun then. */
  const [youtubeReady, setYoutubeReady] = useState(false);
  const onFocusModeChangeRef = React.useRef(onFocusModeChange);
  const pendingToggleRestoreRef = React.useRef<{
    time: number;
    wasPlaying: boolean;
    rate: number;
  } | null>(null);
  const toggleVideoHidden = useCallback(() => {
    const media = mediaRef.current;
    if (media) {
      pendingToggleRestoreRef.current = {
        time: media.currentTime,
        wasPlaying: !media.paused,
        rate: media.playbackRate,
      };
    }
    setVideoHidden((v) => !v);
  }, [mediaRef]);

  const mediaType = lesson.mediaType ?? 'audio';
  const isVideoLesson = mediaType === 'video' && !!mediaURL;
  const isYoutubeLesson = !!youtubeVideoId;
  const videoLayout = (isVideoLesson || isYoutubeLesson) && !isMobile;
  // A YouTube video cannot be hidden: YouTube's terms want the player visible.
  const showVideoStage = videoLayout && (isYoutubeLesson || !videoHidden);
  const showFocusToggle = mode !== 'dictation' && showVideoStage;
  const focusActive = focusMode && showFocusToggle;

  const toggleFocusMode = useCallback(() => setFocusMode((v) => !v), []);
  const { seekDisabled, hevcWarning } = useLessonMediaStatus({
    mediaRef,
    mediaURL,
    lessonKey: lesson.id,
    youtubeReady,
    isVideoLesson,
    isMobile,
  });

  useEffect(() => {
    onFocusModeChangeRef.current = onFocusModeChange;
  }, [onFocusModeChange]);

  useEffect(() => {
    onFocusModeChangeRef.current?.(focusActive);
  }, [focusActive]);

  // Make sure the page shell is told to shrink back down if this view unmounts while still expanded.
  useEffect(() => {
    return () => onFocusModeChangeRef.current?.(false);
  }, []);

  const activeTranscriptIndex = useMemo(
    () => findActiveTranscriptIndex(currentTime, transcript),
    [currentTime, transcript]
  );
  const activeSentence =
    activeTranscriptIndex >= 0 ? transcript[activeTranscriptIndex] : undefined;

  /** Where AI analysis reads the sentence audio: YouTube lessons have no upload. */
  const aiMediaSource = useMemo<ShadowingMediaSource | null>(
    () =>
      youtubeVideoId ? { youtubeVideoId } : mediaStoragePath ? { mediaStoragePath } : null,
    [youtubeVideoId, mediaStoragePath]
  );

  const {
    activeShadowingSentenceId,
    activeShadowingSentence,
    isShadowingPanelOpen,
    getShadowingEntry,
    closeShadowingPanel,
    onAnalyzeShadowingSentence,
    shadowingAutoAnalyze,
    shadowingAutoStopped,
    setShadowingAutoAnalyze,
    aiButton,
  } = useShadowingAiPanel({
    lessonId,
    lessonKey: lesson.id,
    aiMediaSource,
    transcript,
    mode,
    hideCaptions,
    focusActive,
    isMobile,
    currentTime,
    activeSentence,
    scrollContainerRef,
    onShadowingPanelOpenChange,
  });

  const { translationLines, viButton, followSentence, viSentence } = useSentenceTranslations({
    lessonId,
    title: lesson.name,
    transcript,
    mode,
    currentTime,
    completedSentences,
  });

  const focusSentence = viSentence ?? activeSentence;

  const handleSentenceClick = useCallback(
    (sentence: Sentence) => {
      followSentence(sentence.id);
      onSentenceClick(sentence);
    },
    [followSentence, onSentenceClick]
  );

  const way = usePracticeWay(mode);
  // On a phone, Dictation shows them in the line instead: the keyboard covers this place.
  const showLineButtons = isLineByLine(way) && !!activeSentence && !(mode === 'dictation' && isMobile);
  const lineDone = !!activeSentence && !!completedSentences[activeSentence.id];

  // Speaking check: Shadowing only, where reading the text aloud is the exercise.
  const [speakingOpen, setSpeakingOpen] = useState(false);
  const speakingAvailable = mode === 'shadowing' && !!lessonId && !!aiMediaSource && !focusActive;
  const openSpeakingCheck = useCallback(() => {
    mediaRef.current?.pause();
    setSpeakingOpen(true);
  }, [mediaRef]);
  useEffect(() => {
    if (!speakingAvailable) setSpeakingOpen(false);
  }, [speakingAvailable]);

  useBackgroundMusic({ mode, micOpen: speakingOpen, clipPlaying: isPlaying });

  useEffect(() => {
    setVideoHidden(false);
    setFocusMode(false);
  }, [lesson.id]);

  useEffect(() => {
    if (!showFocusToggle) setFocusMode(false);
  }, [showFocusToggle]);

  useEffect(() => {
    const media = mediaRef.current;
    if (!media) return;
    if (Number.isFinite(playbackRate) && Math.abs(media.playbackRate - playbackRate) > 0.001) {
      media.playbackRate = playbackRate;
    }
  }, [lesson.id, mediaURL, videoHidden, showVideoStage, playbackRate, mediaRef, youtubeReady]);

  const mediaEvents = {
    onLoadedMetadata: (e: React.SyntheticEvent<HTMLMediaElement>) => {
      const media = e.currentTarget;
      setDuration(media.duration);

      const restore = pendingToggleRestoreRef.current;
      if (!restore) return;

      if (Number.isFinite(restore.rate) && Math.abs(media.playbackRate - restore.rate) > 0.001) {
        media.playbackRate = restore.rate;
      }

      if (Number.isFinite(restore.time) && restore.time >= 0) {
        try {
          const seekTarget =
            Number.isFinite(media.duration) && media.duration > 0
              ? Math.min(restore.time, Math.max(0, media.duration - 0.05))
              : restore.time;
          media.currentTime = seekTarget;
        } catch {
          // metadata can report duration before seekability; ignore
        }
      }

      if (restore.wasPlaying && media.paused) {
        media.play().catch(() => {});
      }

      pendingToggleRestoreRef.current = null;
    },
    onEnded: () => setIsPlaying(false),
    onPlay: () => setIsPlaying(true),
    onPause: () => setIsPlaying(false),
    onError: (e: React.SyntheticEvent<HTMLMediaElement>) => onMediaError?.(e),
  };

  return (
    <div className={`flex flex-col flex-1 min-h-0 ${videoLayout ? 'gap-4' : 'gap-3'}`}>
      {youtubeVideoId && !mediaURL && (
        <div className={`relative ${focusActive ? 'flex-1 min-h-0' : 'shrink-0'}`}>
          <YouTubeStage
            videoId={youtubeVideoId}
            mediaRef={mediaRef}
            setIsPlaying={setIsPlaying}
            setDuration={setDuration}
            onReadyChange={setYoutubeReady}
            className={
              focusActive
                ? 'w-full h-full mx-auto rounded-2xl border border-gray-800'
                : isMobile
                  ? 'w-full aspect-video min-h-[200px] rounded-2xl border border-gray-800'
                  : 'w-full max-w-4xl mx-auto aspect-video min-h-[200px] max-h-[35vh] rounded-2xl border border-gray-800'
            }
          />
        </div>
      )}
      {isVideoLesson && isMobile && mediaURL && (
        <p className="text-xs text-gray-500 text-center px-2 shrink-0">
          Video hidden on mobile - audio + transcript still work.
        </p>
      )}

      {mediaURL && isVideoLesson && isMobile && (
        <video
          ref={mediaRef as React.RefObject<HTMLVideoElement>}
          src={mediaURL}
          playsInline
          preload="auto"
          className="fixed w-px h-px opacity-0 -left-[9999px] pointer-events-none"
          {...mediaEvents}
        />
      )}

      {mediaURL && isVideoLesson && !isMobile && videoHidden && (
        <video
          ref={mediaRef as React.RefObject<HTMLVideoElement>}
          src={mediaURL}
          playsInline
          preload="auto"
          className="fixed w-px h-px opacity-0 -left-[9999px] pointer-events-none"
          {...mediaEvents}
        />
      )}

      {mediaURL && isVideoLesson && !isMobile && showVideoStage && (
        <div className={`relative ${focusActive ? 'flex-1 min-h-0' : 'shrink-0'}`}>
          <VideoPane
            ref={mediaRef as React.RefObject<HTMLVideoElement>}
            src={mediaURL}
            videoHidden={false}
            expanded={focusActive}
            onLoadedMetadata={mediaEvents.onLoadedMetadata}
            onEnded={mediaEvents.onEnded}
            onPlay={mediaEvents.onPlay}
            onPause={mediaEvents.onPause}
            onError={mediaEvents.onError}
          />
          {hevcWarning && (
            <div
              className="absolute inset-0 flex items-center justify-center bg-slate-950/80 text-xs font-medium text-gray-100 px-3 text-center pointer-events-none rounded-2xl"
              role="status"
            >
              Video can&apos;t play here. Audio still works.
            </div>
          )}
        </div>
      )}

      {mediaURL && !isVideoLesson && (
        <audio ref={mediaRef} src={mediaURL} preload="auto" className="hidden" {...mediaEvents} loop={false} />
      )}

      {resumeTarget && onResume && onDismissResume && (
        <ResumePrompt
          target={resumeTarget}
          totalSentences={transcript.length}
          onResume={onResume}
          onDismiss={onDismissResume}
        />
      )}

      {focusActive ? (
        // Same sentence as VI: between lines it keeps the one just heard, so its
        // Vietnamese line shows with it instead of a beat later.
        <FocusCaption
          sentence={focusSentence}
          hideCaptions={hideCaptions}
          translation={focusSentence ? translationLines.get(focusSentence.id) : undefined}
        />
      ) : (
        <div
          key={mode}
          className={cn(
            'mode-content-fade flex-1 min-h-0 flex overflow-hidden',
            isMobile && 'flex-col',
            isShadowingPanelOpen && (isMobile ? 'gap-2' : 'gap-3')
          )}
        >
          <div
            className={cn(
              'min-w-0',
              isMobile
                ? 'flex-1 min-h-0'
                : cn('h-full transition-[width] duration-300 ease-in-out', isShadowingPanelOpen ? 'flex-1' : 'w-full')
            )}
          >
            <MemoTranscript
              transcript={transcript}
              currentTime={currentTime}
              appMode={mode}
              hideCaptions={hideCaptions}
              dictationInputs={dictationInputs}
              completedSentences={completedSentences}
              shadowingCompleted={shadowingCompleted}
              scrollContainerRef={scrollContainerRef}
              onSentenceClick={handleSentenceClick}
              onDictationChange={onDictationChange}
              onDictationKeyDown={onDictationKeyDown}
              onDictationRetry={onDictationRetry}
              isMobile={isMobile}
              activeShadowingSentenceId={activeShadowingSentenceId}
              isShadowingPanelOpen={isShadowingPanelOpen}
              translations={translationLines}
            />
          </div>
          <ShadowingDockArea
            isMobile={isMobile}
            isOpen={isShadowingPanelOpen}
            sentenceId={activeShadowingSentenceId}
            entry={activeShadowingSentenceId != null ? getShadowingEntry(activeShadowingSentenceId) : undefined}
            sentenceText={activeShadowingSentence?.text ?? ''}
            onClose={closeShadowingPanel}
            onAnalyze={onAnalyzeShadowingSentence}
            autoAnalyze={shadowingAutoAnalyze}
            autoStopped={shadowingAutoStopped}
            onAutoAnalyzeChange={setShadowingAutoAnalyze}
          />
        </div>
      )}

      {speakingOpen && lessonId && aiMediaSource && (
        <SpeakingCheckModal
          lessonId={lessonId}
          transcript={transcript}
          media={aiMediaSource}
          onClose={() => setSpeakingOpen(false)}
        />
      )}

      {/* Control bar: always the last item, so it stays pinned to the bottom of the screen in every mode. */}
      {(mediaURL || youtubeVideoId) && (
        <div className="shrink-0 space-y-3">
          {showLineButtons && activeSentence && (
            <LineButtons
              onAgain={() => handleSentenceClick(activeSentence)}
              onNext={onNextLine}
              nextOff={mode === 'dictation' ? !lineDone : mode === 'listen' && activeTranscriptIndex === transcript.length - 1}
              nextTitle={mode === 'dictation' && !lineDone ? 'Type this line first' : mode === 'shadowing' ? 'Mark this line done and play the next one (Enter)' : 'Next line (Enter)'}
            />
          )}
          <MemoPlayer
            isPlaying={isPlaying}
            duration={duration}
            clock={clock}
            playbackRate={playbackRate}
            repeatCount={repeatCount}
            onPlayPause={onPlayPause}
            onSeek={onSeek}
            onSpeedChange={onSpeedChange}
            onRepeatCountChange={onRepeatCountChange}
            seekDisabled={seekDisabled}
            showVideoToggle={isVideoLesson}
            videoHidden={videoHidden}
            onToggleVideoHidden={toggleVideoHidden}
            showCaptionsToggle={mode !== 'dictation' && !!onToggleHideCaptions}
            captionsHidden={!!hideCaptions}
            onToggleCaptions={onToggleHideCaptions}
            showFocusToggle={showFocusToggle}
            focusMode={focusActive}
            onToggleFocusMode={showFocusToggle ? toggleFocusMode : undefined}
            ai={aiButton}
            vi={viButton}
            onSpeakingCheck={speakingAvailable ? openSpeakingCheck : undefined}
          />

        </div>
      )}
    </div>
  );
}
