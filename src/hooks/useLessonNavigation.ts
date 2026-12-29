'use client';

import type React from 'react';
import { useCallback, useEffect, useEffectEvent, useRef, useState, type MutableRefObject, type RefObject } from 'react';
import { buildItemSearchString, parseItemFromSearch, pickLatestLessonId, pushItemHistoryState } from '@/lib/item-url';
import { OPEN_LIBRARY_EVENT } from '@/lib/nav';
import { suggestNamesForLessonIds } from '@/lib/suggestLessonNames';
import { userMessage } from '@/shared/errors/networkError';
import type { LessonRow } from '@/lib/lessonRows';
import type { AppToast } from '@/components/AppModals';
import type { AppMode, ExpandedSections, LessonItem, LessonSource, SidebarFolder } from '@/types';

const LIBRARY_SEARCH = '?view=listen';


interface UseLessonNavigationOptions {
  selectedItem: { id: string; type: 'lesson'; data: LessonItem } | null;
  selectedItemRef: RefObject<{ id: string; type: 'lesson'; data: LessonItem } | null>;
  setSelectedItem: React.Dispatch<React.SetStateAction<{ id: string; type: 'lesson'; data: LessonItem } | null>>;
  lessonsList: LessonRow[];
  lessonsListEffective: LessonRow[];
  recentLessonIds: string[];
  isListLoading: boolean;
  effectiveFolders: SidebarFolder[];
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  transcriptScrollByItemIdRef: MutableRefObject<Map<string, number>>;
  setExpandedSections: React.Dispatch<React.SetStateAction<ExpandedSections>>;
  handleLoadLesson: (id: string) => Promise<'loaded' | 'failed' | 'superseded'>;
  handleNewLesson: () => void;
  handleRenameLesson: (id: string, name: string) => Promise<void>;
  handleModeChange: (mode: AppMode, fromStart?: boolean) => Promise<void>;
  setHeaderItemMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setToast: React.Dispatch<React.SetStateAction<AppToast | null>>;
  isE2EMode: boolean;
  setTranscriptText: (t: string) => void;
  setIsStarted: (v: boolean) => void;
  setLessonName: (n: string) => void;
  setMediaURL: (u: string | null) => void;
  setYoutubeVideoId: (id: string | null) => void;
}

/**
 * Owns lesson selection, URL query hydration, browser popstate history, transcript
 * scroll memory across lesson switches, and the dev-only E2E lesson seed.
 */
export function useLessonNavigation({
  selectedItem,
  selectedItemRef,
  setSelectedItem,
  lessonsList,
  lessonsListEffective,
  recentLessonIds,
  isListLoading,
  effectiveFolders,
  scrollContainerRef,
  transcriptScrollByItemIdRef,
  setExpandedSections,
  handleLoadLesson,
  handleNewLesson,
  handleRenameLesson,
  handleModeChange,
  setHeaderItemMenuOpen,
  setToast,
  isE2EMode,
  setTranscriptText,
  setIsStarted,
  setLessonName,
  setMediaURL,
  setYoutubeVideoId,
}: UseLessonNavigationOptions) {
  const urlHydratedRef = useRef(false);
  const lessonsListRef = useRef<LessonRow[]>([]);
  lessonsListRef.current = lessonsListEffective;

  const saveTranscriptScrollForCurrentLesson = useCallback(() => {
    const cur = selectedItemRef.current;
    if (cur?.type === 'lesson' && scrollContainerRef.current) {
      transcriptScrollByItemIdRef.current.set(cur.id, scrollContainerRef.current.scrollTop);
    }
  }, [scrollContainerRef, selectedItemRef, transcriptScrollByItemIdRef]);

  /** Read from ref so async callbacks (e.g. FileReader in modals) always see the latest list after delete/reload. */
  const getTakenAudioLessonNames = useCallback(
    () =>
      lessonsListRef.current
        .filter((l) => !l.isTrashed)
        .map((l) => l.name),
    []
  );

  const handleNewLessonWrapper = useCallback(() => {
    saveTranscriptScrollForCurrentLesson();
    handleNewLesson();
    setSelectedItem(null);
  }, [handleNewLesson, saveTranscriptScrollForCurrentLesson, setSelectedItem]);

  /** Closes the lesson and shows the library, as a step Back can undo. */
  const openLibrary = useCallback(() => {
    handleNewLessonWrapper();
    if (window.location.search !== LIBRARY_SEARCH) window.history.pushState({}, '', `${window.location.pathname}${LIBRARY_SEARCH}`);
  }, [handleNewLessonWrapper]);

  useEffect(() => {
    window.addEventListener(OPEN_LIBRARY_EVENT, openLibrary);
    return () => window.removeEventListener(OPEN_LIBRARY_EVENT, openLibrary);
  }, [openLibrary]);

  const applySelectionFromRow = useCallback(
    (
      row: {
        id: string;
        name: string;
        language: string;
        dictationProgress: number;
        shadowingProgress: number;
        totalSentences: number;
        hasMedia: boolean;
        mediaType: 'audio' | 'video';
        source?: LessonSource;
        folderId?: string | null;
      },
      opts?: { pushHistory?: boolean }
    ) => {
      saveTranscriptScrollForCurrentLesson();
      const pushHistory = opts?.pushHistory !== false;
      const lesson: LessonItem = {
        id: row.id,
        name: row.name,
        language: 'en',
        dictationProgress: row.dictationProgress,
        shadowingProgress: row.shadowingProgress,
        hasMedia: row.hasMedia,
        mediaType: row.mediaType ?? 'audio',
        source: row.source,
        type: 'lesson',
      };
      if (row.folderId) {
        setExpandedSections((prev) => {
          const next = { ...prev, [`folder:${row.folderId}`]: true };
          const parentId = effectiveFolders.find((f) => f.id === row.folderId)?.parentId;
          if (parentId) next[`folder:${parentId}`] = true;
          return next;
        });
      }
      setSelectedItem({ id: row.id, type: 'lesson', data: lesson });

      void handleLoadLesson(row.id).then((result) => {
        if (result !== 'failed') return;
        // Nothing half-loaded stays on screen: back to the start page with a message.
        setToast({ message: `Could not open "${row.name}". Check your connection and try again.`, type: 'error' });
        handleNewLesson();
        setSelectedItem(null);
      });
      void handleModeChange('listen', true);
      if (pushHistory) pushItemHistoryState(row);
    },
    [
      handleLoadLesson,
      handleNewLesson,
      handleModeChange,
      saveTranscriptScrollForCurrentLesson,
      effectiveFolders,
      setExpandedSections,
      setSelectedItem,
      setToast,
    ]
  );

  const handleItemSelect = useCallback(
    (item: LessonItem) => {
      const row = lessonsListEffective.find((l) => l.id === item.id);
      if (!row || row.isTrashed) return;
      applySelectionFromRow(row, { pushHistory: true });
    },
    [lessonsListEffective, applySelectionFromRow]
  );

  useEffect(() => {
    if (isListLoading) return;
    if (urlHydratedRef.current) return;
    urlHydratedRef.current = true;
    const parsed = parseItemFromSearch(window.location.search);
    if (!parsed) return;
    const id = parsed.kind === 'latest' ? pickLatestLessonId(recentLessonIds, lessonsListRef.current) : parsed.id;
    if (!id) return;
    const row = lessonsListRef.current.find((l) => l.id === id && !l.isTrashed);
    if (!row) return;
    applySelectionFromRow(row, { pushHistory: false });
    const qs = buildItemSearchString(row);
    window.history.replaceState(
      { itemId: row.id, itemType: 'lesson' },
      '',
      `${window.location.pathname}?${qs}`
    );
  }, [isListLoading, lessonsList, recentLessonIds, applySelectionFromRow]);

  const onPop = useEffectEvent(() => {
    // The address says which lesson: Next may drop our own history state.
    const parsed = parseItemFromSearch(window.location.search);
    const id = parsed && parsed.kind !== 'latest' ? parsed.id : null;
    const row = id ? lessonsListRef.current.find((l) => l.id === id && !l.isTrashed) : undefined;
    if (row) applySelectionFromRow(row, { pushHistory: false });
    else handleNewLessonWrapper();
  });
  // Added once: Next renders in the middle of a popstate, and a listener swapped then misses it.
  useEffect(() => {
    const listener = () => onPop();
    window.addEventListener('popstate', listener);
    return () => window.removeEventListener('popstate', listener);
  }, []);

  // Load a synthetic lesson from localStorage when running under E2E mode.
  // The test script seeds `__e2e_lesson__` before navigation.
  useEffect(() => {
    if (!isE2EMode) return;
    try {
      const raw = localStorage.getItem('__e2e_lesson__');
      if (!raw) return;
      const lesson = JSON.parse(raw) as {
        id: string;
        name: string;
        transcriptText: string;
        mediaDataUrl?: string;
        youtubeVideoId?: string;
      };
      setTranscriptText(lesson.transcriptText ?? '');
      setIsStarted(true);
      setLessonName(lesson.name ?? 'E2E Lesson');
      setMediaURL(lesson.mediaDataUrl ?? null);
      setYoutubeVideoId(lesson.youtubeVideoId ?? null);
      setSelectedItem({
        id: lesson.id,
        type: 'lesson',
        data: {
          id: lesson.id,
          name: lesson.name,
          language: 'en',
          dictationProgress: 0,
          shadowingProgress: 0,
          hasMedia: !!(lesson.mediaDataUrl || lesson.youtubeVideoId),
          mediaType: lesson.youtubeVideoId ? 'video' : 'audio',
          source: lesson.youtubeVideoId ? 'youtube' : 'upload',
          type: 'lesson',
        },
      });
    } catch {
      /* ignore parse errors */
    }
  }, [isE2EMode, setTranscriptText, setIsStarted, setLessonName, setMediaURL, setYoutubeVideoId, setSelectedItem]);

  const handleHeaderRenameCurrent = useCallback(() => {
    if (!selectedItem) return;
    const cur = selectedItem.data.name;
    const next = window.prompt('Rename to:', cur);
    if (next == null) return;
    const t = next.trim();
    if (!t || t === cur) return;
    void handleRenameLesson(selectedItem.id, t);
    setSelectedItem((prev) =>
      prev && prev.id === selectedItem.id ? { ...prev, data: { ...prev.data, name: t } } : prev
    );
    setHeaderItemMenuOpen(false);
  }, [handleRenameLesson, selectedItem, setHeaderItemMenuOpen, setSelectedItem]);

  const [isSuggestingName, setIsSuggestingName] = useState(false);

  const handleHeaderSuggestRenameCurrent = useCallback(async () => {
    if (!selectedItem || isSuggestingName) return;
    setHeaderItemMenuOpen(false);
    setIsSuggestingName(true);
    try {
      const [result] = await suggestNamesForLessonIds([selectedItem.id]);
      if (!result?.name) {
        setToast({ message: result?.reason ?? 'Could not suggest a name.', type: 'error' });
        return;
      }
      const next = window.prompt('Rename to:', result.name);
      if (next == null) return;
      const t = next.trim();
      if (!t || t === selectedItem.data.name) return;
      await handleRenameLesson(selectedItem.id, t);
      setSelectedItem((prev) =>
        prev && prev.id === selectedItem.id ? { ...prev, data: { ...prev.data, name: t } } : prev
      );
    } catch (err) {
      setToast({ message: userMessage(err, 'Could not suggest a name.'), type: 'error' });
    } finally {
      setIsSuggestingName(false);
    }
  }, [handleRenameLesson, isSuggestingName, selectedItem, setHeaderItemMenuOpen, setSelectedItem, setToast]);

  return {
    getTakenAudioLessonNames,
    handleNewLessonWrapper,
    openLibrary,
    handleItemSelect,
    handleHeaderRenameCurrent,
    handleHeaderSuggestRenameCurrent,
    isSuggestingName,
  };
}
