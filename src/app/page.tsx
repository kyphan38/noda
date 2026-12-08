'use client';

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { findActiveTranscriptIndex } from '@/lib/transcript-scroll';
import { completionPercent } from '@/lib/progress';
import { LoginView } from '@/components/auth/LoginView';
import { Sidebar } from '@/components/Sidebar';
import { AppShell } from '@/components/nav/AppNav';
import { AppHeader } from '@/components/AppHeader';
import { AppModals, type AppToast } from '@/components/AppModals';
import { LessonStage } from '@/components/LessonStage';
import { useMediaPlayer } from '@/hooks/useMediaPlayer';
import { useLessonLogic } from '@/hooks/useLessonLogic';
import { useFolderView } from '@/hooks/useFolderView';
import { useLessonPlaybackActions } from '@/hooks/useLessonPlaybackActions';
import { useLessonNavigation } from '@/hooks/useLessonNavigation';
import { useTranscriptScrollSync } from '@/hooks/useTranscriptScrollSync';
import { useLessonCreateFlow } from '@/hooks/useLessonCreateFlow';
import { useLessonCompletionModal } from '@/hooks/useLessonCompletionModal';
import { useResumePositionSaver } from '@/hooks/useResumePositionSaver';
import { useLessonPlaybackLoop } from '@/hooks/useLessonPlaybackLoop';
import { useAutoScrollActiveSentence } from '@/hooks/useAutoScrollActiveSentence';
import { useGlobalPlaybackShortcuts } from '@/hooks/useGlobalPlaybackShortcuts';
import { useHeaderItemMenuClickOutside } from '@/hooks/useHeaderItemMenu';
import { useMobileViewport } from '@/hooks/use-mobile';
import { useAuthGate } from '@/hooks/useAuthGate';
import { useLessonTrash } from '@/hooks/useLessonTrash';
import { useResumePrompt } from '@/hooks/useResumePrompt';
import { useShadowingControls } from '@/hooks/useShadowingControls';
import { useDictationHandlers } from '@/hooks/useDictationHandlers';
import { useWelcomeLists } from '@/hooks/useWelcomeLists';
import { LessonItem, Sentence } from '@/types';

export default function NodaApp() {
  const viewport = useMobileViewport();

  const [uploadMode, setUploadMode] = useState<'idle' | 'lesson'>('idle');
  const [toast, setToast] = useState<AppToast | null>(null);
  const dismissToast = useCallback(() => setToast(null), []);
  const [trashDeleteIds, setTrashDeleteIds] = useState<string[] | null>(null);
  const [headerItemMenuOpen, setHeaderItemMenuOpen] = useState(false);
  const headerMenuRef = useRef<HTMLDivElement | null>(null);
  const [hideCaptions, setHideCaptions] = useState(false);
  // True while LessonView's Focus Mode (expanded single-line video view) is active.
  const [pageFocusActive, setPageFocusActive] = useState(false);
  // True while the Shadowing Pattern side panel / bottom sheet is open.
  const [shadowingPanelWide, setShadowingPanelWide] = useState(false);

  const [selectedItem, setSelectedItem] = useState<{
    id: string;
    type: 'lesson';
    data: LessonItem;
  } | null>(null);

  const mobileSidebarInitialCloseRef = useRef(false);

  const {
    setMediaFile, mediaURL, setMediaURL,
    duration, setDuration, currentTime, setCurrentTime, reportPlaybackTime, clock,
    isPlaying, setIsPlaying, playbackRate,
    repeatCount, repeatCountRef, sentencePlayCountRef, userSeekTargetRef,
    mediaRef, loopTimeoutRef, isLoopDelayingRef, loopModeRef,
    togglePlayPause, handleSeek, changeSpeed, changeRepeatCount,
  } = useMediaPlayer();

  const {
    appMode,
    setTranscriptText,
    dictationInputs, setDictationInputs, completedSentences, setCompletedSentences,
    shadowingCompleted, setShadowingCompleted, shadowingCompletedRef, loadedProgress,
    isStarted, setIsStarted,
    lessonsList, recentLessonIds, listenAgain, isListLoading, isLessonLoading,
    currentLessonId, mediaStoragePath, youtubeVideoId, setYoutubeVideoId,
    setLessonName,
    isSidebarOpen, setIsSidebarOpen, lessonToDelete, setLessonToDelete,
    expandedSections, setExpandedSections,
    appModeRef, completedSentencesRef, transcript,
    handleLoadLesson, handleNewLesson, handleRenameLesson, handleDeletePermanently,
    handleModeChange: applyLessonAppMode,
    expandSidebarForItem,
  } = useLessonLogic(setMediaFile, setMediaURL);

  const { effectiveFolders, folderLabelById, lessonsListEffective, folderActions } = useFolderView(lessonsList);

  const selectedItemRef = useRef(selectedItem);
  selectedItemRef.current = selectedItem;

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const transcriptScrollByItemIdRef = useRef<Map<string, number>>(new Map());
  const dictationReplayOnceRef = useRef<{ sentenceId: number; end: number } | null>(null);
  const activeSentenceRef = useRef<Sentence | null>(null);
  const lastScrolledIndexRef = useRef<number>(-1);
  const transcriptRef = useRef(transcript);
  transcriptRef.current = transcript;
  const dictationInputsRef = useRef(dictationInputs);
  dictationInputsRef.current = dictationInputs;

  // Dev-only E2E bypass: set NEXT_PUBLIC_E2E_MODE=true to skip Firebase auth.
  const { isMounted, authState, isE2EMode, logout } = useAuthGate();

  useEffect(() => {
    if (!viewport.decided || !viewport.isMobile || mobileSidebarInitialCloseRef.current) return;
    mobileSidebarInitialCloseRef.current = true;
    setIsSidebarOpen(false);
  }, [viewport.decided, viewport.isMobile, setIsSidebarOpen]);

  // Revoke blob URLs whenever mediaURL changes or the app unmounts.
  useEffect(() => {
    return () => {
      if (mediaURL) URL.revokeObjectURL(mediaURL);
    };
  }, [mediaURL]);

  const {
    handleModeChange, handleSeekLesson, togglePlayPauseLesson, handleResetProgress,
  } = useLessonPlaybackActions({
    selectedItem, selectedItemRef, appMode, appModeRef, applyLessonAppMode,
    mediaRef, transcriptRef, activeSentenceRef, dictationReplayOnceRef,
    userSeekTargetRef, sentencePlayCountRef, lastScrolledIndexRef,
    loopTimeoutRef, isLoopDelayingRef, completedSentencesRef,
    dictationInputsRef, shadowingCompletedRef, setCurrentTime, setIsPlaying,
    handleSeek, togglePlayPause, setCompletedSentences, setDictationInputs,
    setShadowingCompleted, setHeaderItemMenuOpen, setToast,
  });

  useEffect(() => {
    setHideCaptions(false);
  }, [selectedItem?.id]);

  const {
    getTakenAudioLessonNames, handleNewLessonWrapper, handleItemSelect, handleHeaderRenameCurrent,
  } = useLessonNavigation({
    selectedItem, selectedItemRef, setSelectedItem, lessonsList, lessonsListEffective,
    recentLessonIds, isListLoading, effectiveFolders, scrollContainerRef,
    transcriptScrollByItemIdRef, expandSidebarForItem, setExpandedSections,
    handleLoadLesson, handleNewLesson, handleRenameLesson, handleModeChange,
    setHeaderItemMenuOpen, setToast, isE2EMode, setTranscriptText,
    setIsStarted, setLessonName, setMediaURL, setYoutubeVideoId,
  });

  const { handleLessonCreated, handleLessonsCreated, handleYoutubeLessonCreated } = useLessonCreateFlow(
    setSelectedItem,
    handleLoadLesson,
    handleModeChange,
    setUploadMode,
    setToast,
    getTakenAudioLessonNames,
    expandSidebarForItem
  );

  const openNewLessonModal = useCallback(() => {
    handleNewLessonWrapper();
    setUploadMode('lesson');
  }, [handleNewLessonWrapper]);

  const closeUploadModal = () => {
    setUploadMode('idle');
  };

  const { recentLessons, listenAgainLessons } = useWelcomeLists(lessonsListEffective, recentLessonIds, listenAgain);

  const showError = useCallback((message: string) => setToast({ message, type: 'error' }), []);
  const { handleTrashItem, handleRestoreItem, handleDeleteForeverMany } = useLessonTrash({
    selectedId: selectedItem?.id,
    onSelectedTrashed: handleNewLessonWrapper,
    onError: showError,
    askDeleteForever: setTrashDeleteIds,
  });

  const handleToggleSection = useCallback(
    (section: string, expanded: boolean) => {
      setExpandedSections((prev) => ({ ...prev, [section]: expanded }));
    },
    [setExpandedSections]
  );

  useHeaderItemMenuClickOutside(headerItemMenuOpen, setHeaderItemMenuOpen, headerMenuRef);

  const { showCleanupModal, setShowCleanupModal } = useLessonCompletionModal(
    selectedItem,
    isStarted,
    transcript,
    appMode,
    completedSentences,
    shadowingCompleted
  );

  const { cycleRepeatCount, handleShadowingNext, handleShadowingNextTap } = useShadowingControls({
    repeatCount,
    changeRepeatCount,
    mediaRef,
    transcriptRef,
    activeSentenceRef,
    shadowingCompletedRef,
    setShadowingCompleted,
    userSeekTargetRef,
    setCurrentTime,
    setIsPlaying,
    loopTimeoutRef,
    isLoopDelayingRef,
    sentencePlayCountRef,
    lastScrolledIndexRef,
  });

  useLessonPlaybackLoop(
    isPlaying,
    transcript,
    reportPlaybackTime,
    mediaRef,
    loopTimeoutRef,
    isLoopDelayingRef,
    loopModeRef,
    appModeRef,
    completedSentencesRef,
    activeSentenceRef,
    dictationReplayOnceRef,
    repeatCountRef,
    sentencePlayCountRef,
    userSeekTargetRef
  );

  useAutoScrollActiveSentence(currentTime, transcript, scrollContainerRef, lastScrolledIndexRef);

  useTranscriptScrollSync({
    appMode,
    selectedItemId: selectedItem?.id,
    selectedItemType: selectedItem?.type,
    currentTime,
    transcript,
    completedSentences,
    mediaRef,
    scrollContainerRef,
    lastScrolledIndexRef,
    transcriptScrollByItemIdRef,
  });

  const { handleSentenceClick, handleDictationChange, handleDictationKeyDown, handleDictationRetry } =
    useDictationHandlers({
      activeSentenceRef,
      appModeRef,
      completedSentencesRef,
      dictationInputsRef,
      dictationReplayOnceRef,
      isLoopDelayingRef,
      lastScrolledIndexRef,
      loopTimeoutRef,
      mediaRef,
      scrollContainerRef,
      sentencePlayCountRef,
      setCompletedSentences,
      setCurrentTime,
      setDictationInputs,
      setIsPlaying,
      transcriptRef,
      userSeekTargetRef,
    });

  useGlobalPlaybackShortcuts(
    selectedItem?.type,
    appMode,
    selectedItem?.type === 'lesson' ? () => setHideCaptions((v) => !v) : undefined,
    handleModeChange,
    togglePlayPauseLesson,
    cycleRepeatCount,
    loopTimeoutRef,
    isLoopDelayingRef,
    mediaRef,
    activeSentenceRef,
    dictationReplayOnceRef,
    handleShadowingNext,
    transcriptRef,
    userSeekTargetRef,
    completedSentencesRef,
    handleDictationKeyDown,
    handleSeekLesson,
    setCurrentTime,
    sentencePlayCountRef
  );

  const activeTranscriptIndex = useMemo(
    () => findActiveTranscriptIndex(currentTime, transcript),
    [currentTime, transcript]
  );
  useResumePositionSaver(
    currentLessonId,
    appMode,
    activeTranscriptIndex,
    currentTime,
    isStarted && !!selectedItem && selectedItem.id === currentLessonId
  );

  const { resumeTarget, dismissResume, handleResume } = useResumePrompt({
    loadedProgress,
    selectedId: selectedItem?.id,
    completedSentences,
    transcript,
    isPlaying,
    appModeRef,
    handleModeChange,
    mediaRef,
    setCurrentTime,
    activeSentenceRef,
    lastScrolledIndexRef,
    scrollContainerRef,
  });

  const handleLogout = useCallback(async () => {
    await logout();
    window.history.replaceState({}, '', window.location.pathname);
  }, [logout]);

  if (!isMounted || !viewport.decided || authState === 'loading') {
    return null;
  }

  if (authState !== 'authenticated') {
    return <LoginView appName="noda" subtitle="Listen, write, then speak." />;
  }

  return (
    <AppShell onLogout={handleLogout} railJoined={isSidebarOpen && !viewport.isMobile}>
      <div className="flex flex-1 min-h-0 bg-gray-950 text-gray-100 font-sans overflow-hidden selection:bg-gray-500/40">
        <div>
          <Sidebar
            isOpen={isSidebarOpen}
            onToggle={setIsSidebarOpen}
            lessons={lessonsListEffective}
            folders={effectiveFolders}
            folderActions={folderActions}
            isListLoading={isListLoading}
            selectedItemId={selectedItem?.id}
            expandedSections={expandedSections}
            onItemSelect={handleItemSelect}
            onNewLesson={openNewLessonModal}
            onTrashItem={handleTrashItem}
            onRestoreItem={handleRestoreItem}
            onDeleteForever={setLessonToDelete}
            onDeleteForeverMany={handleDeleteForeverMany}
            onRenameLesson={handleRenameLesson}
            onLogout={handleLogout}
            onToggleSection={handleToggleSection}
            isMobile={viewport.isMobile}
          />
        </div>

        <div className="flex-1 flex flex-col h-full overflow-hidden relative">
          <div
            className={`mx-auto w-full p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:p-4 md:pb-[max(1rem,env(safe-area-inset-bottom))] flex flex-col h-full min-h-0 transition-[max-width] duration-300 ${
              pageFocusActive ? 'max-w-none' : shadowingPanelWide ? 'max-w-6xl' : 'max-w-4xl'
            }`}
          >
            <AppHeader
              isSidebarOpen={isSidebarOpen}
              onOpenSidebar={() => setIsSidebarOpen(true)}
              isMobile={viewport.isMobile}
              selectedItem={selectedItem}
              appMode={appMode}
              onModeChange={handleModeChange}
              headerItemMenuOpen={headerItemMenuOpen}
              setHeaderItemMenuOpen={setHeaderItemMenuOpen}
              headerMenuRef={headerMenuRef}
              onRenameCurrent={handleHeaderRenameCurrent}
              transcript={transcript}
              modeProgress={
                appMode === 'listen' || transcript.length === 0
                  ? null
                  : completionPercent(
                      appMode === 'dictation' ? completedSentences : shadowingCompleted,
                      transcript.length
                    )
              }
              onResetProgress={
                appMode === 'listen'
                  ? undefined
                  : () => {
                      handleResetProgress();
                      setHeaderItemMenuOpen(false);
                    }
              }
              onDeleteCurrent={() => {
                const id = selectedItem?.id;
                if (id) void handleTrashItem(id);
                setHeaderItemMenuOpen(false);
              }}
            />

            <LessonStage
              selectedItem={selectedItem}
              uploadMode={uploadMode}
              isLessonLoading={isLessonLoading}
              isMobile={viewport.isMobile}
              recentLessons={recentLessons}
              listenAgainLessons={listenAgainLessons}
              onSelectLesson={handleItemSelect}
              onNewLesson={openNewLessonModal}
              onOpenSidebar={() => setIsSidebarOpen(true)}
              onCloseUploadModal={closeUploadModal}
              onLessonCreated={handleLessonCreated}
              onLessonsCreated={handleLessonsCreated}
              onYoutubeLessonCreated={handleYoutubeLessonCreated}
              getTakenAudioLessonNames={getTakenAudioLessonNames}
              folderOptions={effectiveFolders.map((f) => ({ id: f.id, name: folderLabelById.get(f.id) ?? f.name }))}
              onNotify={(message, type) => setToast({ message, type })}
              lessonId={currentLessonId}
              mediaStoragePath={mediaStoragePath}
              youtubeVideoId={youtubeVideoId}
              appMode={appMode}
              isPlaying={isPlaying}
              duration={duration}
              currentTime={currentTime}
              clock={clock}
              playbackRate={playbackRate}
              repeatCount={repeatCount}
              onPlayPause={togglePlayPauseLesson}
              onSeek={handleSeekLesson}
              onSpeedChange={changeSpeed}
              onRepeatCountChange={changeRepeatCount}
              transcript={transcript}
              dictationInputs={dictationInputs}
              completedSentences={completedSentences}
              shadowingCompleted={shadowingCompleted}
              scrollContainerRef={scrollContainerRef}
              onSentenceClick={handleSentenceClick}
              onDictationChange={handleDictationChange}
              onDictationKeyDown={handleDictationKeyDown}
              onDictationRetry={handleDictationRetry}
              onShadowingNext={handleShadowingNextTap}
              hideCaptions={hideCaptions}
              onToggleHideCaptions={() => setHideCaptions((v) => !v)}
              mediaRef={mediaRef}
              mediaURL={mediaURL}
              setDuration={setDuration}
              setIsPlaying={setIsPlaying}
              onFocusModeChange={setPageFocusActive}
              resumeTarget={resumeTarget}
              onResume={handleResume}
              onDismissResume={dismissResume}
              onShadowingPanelOpenChange={setShadowingPanelWide}
            />
          </div>
        </div>

        <AppModals
          lessonToDelete={lessonToDelete}
          setLessonToDelete={setLessonToDelete}
          trashDeleteIds={trashDeleteIds}
          setTrashDeleteIds={setTrashDeleteIds}
          showCleanupModal={showCleanupModal}
          setShowCleanupModal={setShowCleanupModal}
          selectedItem={selectedItem}
          transcript={transcript}
          toast={toast}
          dismissToast={dismissToast}
          setToast={setToast}
          handleDeletePermanently={handleDeletePermanently}
          handleNewLessonWrapper={handleNewLessonWrapper}
          handleTrashItem={handleTrashItem}
        />
      </div>
    </AppShell>
  );
}
