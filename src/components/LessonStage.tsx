'use client';

import React from 'react';
import { WelcomeScreen } from '@/components/WelcomeScreen';
import { NewLessonModal, type LessonData, type YoutubeLessonData } from '@/components/NewLessonModal';
import { LessonView } from '@/components/LessonView';
import type { PlaybackClock } from '@/lib/playbackClock';
import type { ResumeTarget } from '@/lib/progress';
import type { AppMode, CompletedSentences, DictationInputs, LessonItem, RepeatCount, Sentence } from '@/types';

interface LessonStageProps {
  selectedItem: { id: string; type: 'lesson'; data: LessonItem } | null;
  uploadMode: 'idle' | 'lesson';
  isLessonLoading: boolean;
  isMobile: boolean;
  recentLessons: LessonItem[];
  listenAgainLessons: LessonItem[];
  onSelectLesson: (item: LessonItem) => void;
  onNewLesson: () => void;
  onOpenSidebar: () => void;
  onCloseUploadModal: () => void;
  onLessonCreated: (data: LessonData, onUploadProgress: (fraction: number) => void) => void | Promise<void>;
  onLessonsCreated: (
    items: LessonData[],
    onUploadProgress: (index: number, fraction: number) => void,
    onItemDone: (index: number) => void
  ) => Promise<void>;
  onYoutubeLessonCreated: (data: YoutubeLessonData) => Promise<void>;
  getTakenAudioLessonNames: () => string[];
  folderOptions: Array<{ id: string; name: string }>;
  onNotify: (message: string, type: 'success' | 'error' | 'info') => void;
  lessonId: string | null;
  mediaStoragePath: string | null;
  youtubeVideoId: string | null;
  appMode: AppMode;
  isPlaying: boolean;
  duration: number;
  currentTime: number;
  clock: PlaybackClock;
  playbackRate: number;
  repeatCount: RepeatCount;
  onPlayPause: () => void;
  onSeek: (time: number) => void;
  onSpeedChange: (speed: number) => void;
  onRepeatCountChange: (count: RepeatCount) => void;
  transcript: Sentence[];
  dictationInputs: DictationInputs;
  completedSentences: CompletedSentences;
  shadowingCompleted: CompletedSentences;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  onSentenceClick: (sentence: Sentence) => void;
  onDictationChange: (sentence: Sentence, value: string, opts?: { silent?: boolean }) => void;
  onDictationKeyDown: (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>, sentence: Sentence) => void;
  onDictationRetry: (sentence: Sentence) => void;
  onShadowingNext: () => void;
  hideCaptions: boolean;
  onToggleHideCaptions: () => void;
  mediaRef: React.RefObject<HTMLMediaElement | null>;
  mediaURL: string | null;
  setDuration: (d: number) => void;
  setIsPlaying: (v: boolean) => void;
  onFocusModeChange: (active: boolean) => void;
  resumeTarget: ResumeTarget | null;
  onResume: () => void;
  onDismissResume: () => void;
  onShadowingPanelOpenChange: (open: boolean) => void;
}

/** Main workspace content area: WelcomeScreen, NewLessonModal, loading skeleton, or LessonView. */
export function LessonStage(p: LessonStageProps) {
  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {!p.selectedItem && p.uploadMode === 'idle' && (
        <WelcomeScreen
          recentLessons={p.recentLessons}
          listenAgainLessons={p.listenAgainLessons}
          onSelectLesson={p.onSelectLesson}
          onNewLesson={p.onNewLesson}
          onOpenSidebar={p.isMobile ? p.onOpenSidebar : undefined}
        />
      )}

      {p.uploadMode === 'lesson' && (
        <NewLessonModal
          onClose={p.onCloseUploadModal}
          onSubmit={p.onLessonCreated}
          onSubmitMany={p.onLessonsCreated}
          onSubmitYoutube={p.onYoutubeLessonCreated}
          getTakenAudioLessonNames={p.getTakenAudioLessonNames}
          folders={p.folderOptions}
          onNotify={p.onNotify}
        />
      )}

      {p.selectedItem && p.isLessonLoading && (
        <div
          className="flex-1 min-h-0 rounded-xl border border-gray-800 bg-gray-900 p-3 md:p-4 space-y-4"
          aria-busy="true"
          aria-label="Loading lesson"
        >
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="flex items-center gap-4">
              <div className="skeleton-shimmer h-3 w-6 rounded" />
              <div className="skeleton-shimmer h-4 rounded" style={{ width: `${55 + ((i * 37) % 40)}%` }} />
            </div>
          ))}
        </div>
      )}

      {p.selectedItem?.type === 'lesson' && !p.isLessonLoading && (
        <div key={p.selectedItem.id} className="flex flex-col flex-1 min-h-0">
          <LessonView
            lesson={p.selectedItem.data}
            lessonId={p.lessonId}
            mediaStoragePath={p.mediaStoragePath}
            youtubeVideoId={p.youtubeVideoId}
            mode={p.appMode}
            isPlaying={p.isPlaying}
            duration={p.duration}
            currentTime={p.currentTime}
            clock={p.clock}
            playbackRate={p.playbackRate}
            repeatCount={p.repeatCount}
            onPlayPause={p.onPlayPause}
            onSeek={p.onSeek}
            onSpeedChange={p.onSpeedChange}
            onRepeatCountChange={p.onRepeatCountChange}
            transcript={p.transcript}
            dictationInputs={p.dictationInputs}
            completedSentences={p.completedSentences}
            scrollContainerRef={p.scrollContainerRef}
            onSentenceClick={p.onSentenceClick}
            onDictationChange={p.onDictationChange}
            onDictationKeyDown={p.onDictationKeyDown}
            onDictationRetry={p.onDictationRetry}
            onShadowingNext={p.onShadowingNext}
            hideCaptions={p.hideCaptions}
            onToggleHideCaptions={p.onToggleHideCaptions}
            mediaRef={p.mediaRef}
            mediaURL={p.mediaURL}
            isMobile={p.isMobile}
            setDuration={p.setDuration}
            setIsPlaying={p.setIsPlaying}
            onMediaError={(e) => {
              const mediaError = e.currentTarget.error;
              console.error('[media] load error', {
                code: mediaError?.code,
                message: mediaError?.message,
                src: e.currentTarget.currentSrc,
              });
              const message =
                mediaError?.code === 4
                  ? 'This video format is not supported on this device. Try re-encoding it to H.264 MP4.'
                  : 'Could not load media file.';
              p.onNotify(message, 'error');
            }}
            onFocusModeChange={p.onFocusModeChange}
            shadowingCompleted={p.shadowingCompleted}
            resumeTarget={p.resumeTarget}
            onResume={p.onResume}
            onDismissResume={p.onDismissResume}
            onShadowingPanelOpenChange={p.onShadowingPanelOpenChange}
          />
        </div>
      )}
    </div>
  );
}
