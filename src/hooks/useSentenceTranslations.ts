'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import { listLessonTranslations, translateSentences } from '@/lib/db';
import {
  canTranslate,
  nextFetchIndex,
  resolveTargetIndex,
  pickTranslateBatch,
  translationLines,
  usableTranslations,
  viLineId,
  type TranslationLine,
} from '@/lib/translate';
import { viOnStore } from '@/lib/lesson-session';
import { takesTyping } from '@/lib/shortcut-target';
import type { AppMode, CompletedSentences, Sentence } from '@/types';

/** The player's VI switch: Vietnamese under each line you reach. */
export interface PlayerViButton {
  onClick: () => void;
  /** Vietnamese is on. */
  active: boolean;
  loading: boolean;
}

type Options = {
  lessonId: string | null;
  title: string;
  transcript: Sentence[];
  mode: AppMode;
  currentTime: number;
  /** Dictation: lines typed correctly. */
  completedSentences: CompletedSentences;
};

/** Translations kept for the visit per lesson, so switching tabs (which remounts the view) does not reread them. */
const knownByLesson = new Map<string, Map<number, string>>();
const loadedLessons = new Set<string>();

const NO_LINES: ReadonlyMap<number, TranslationLine> = new Map();

/**
 * Sentence translation in a lesson: the VI button and "T" key turn Vietnamese on or off.
 * One model call covers the line and the next untranslated ones, but only lines you reached show it.
 */
export function useSentenceTranslations({
  lessonId,
  title,
  transcript,
  mode,
  currentTime,
  completedSentences,
}: Options) {
  const [known, setKnown] = useState<ReadonlyMap<number, string>>(() =>
    lessonId ? new Map(knownByLesson.get(lessonId)) : new Map()
  );
  const [pending, setPending] = useState<ReadonlySet<number>>(new Set());
  const [errors, setErrors] = useState<ReadonlyMap<number, string>>(new Map());
  const [open, setOpen] = useState<ReadonlySet<number>>(new Set());

  const remember = useCallback(
    (items: Iterable<[number, string]>) => {
      if (!lessonId) return;
      const store = knownByLesson.get(lessonId) ?? new Map<number, string>();
      for (const [id, vi] of items) store.set(id, vi);
      knownByLesson.set(lessonId, store);
      setKnown(new Map(store));
    },
    [lessonId]
  );

  // Saved translations of this lesson, read once per visit. No call goes out before they are here.
  const [readLessonId, setReadLessonId] = useState<string | null>(null);
  const savedRead = !!lessonId && (readLessonId === lessonId || loadedLessons.has(lessonId));
  useEffect(() => {
    if (!lessonId || loadedLessons.has(lessonId) || transcript.length === 0) return;
    let alive = true;
    listLessonTranslations(lessonId)
      .then((docs) => {
        loadedLessons.add(lessonId);
        if (alive) remember(usableTranslations(docs, transcript));
      })
      .catch(() => {})
      .finally(() => alive && setReadLessonId(lessonId));
    return () => {
      alive = false;
    };
  }, [lessonId, transcript, remember]);

  // The last sentence really played or tapped: at a loop's pause and in a tap's pre-roll the
  // time sits in a gap, where it alone would point at a neighbour.
  const [followedId, setFollowedId] = useState<number | null>(null);
  const playingId = transcript.find((s) => currentTime >= s.start && currentTime < s.end)?.id ?? null;
  const [prevPlayingId, setPrevPlayingId] = useState(playingId);
  if (playingId !== prevPlayingId) {
    setPrevPlayingId(playingId);
    if (playingId != null) setFollowedId(playingId);
  }
  const followSentence = useCallback((id: number) => setFollowedId(id), []);

  const available = !!lessonId && transcript.length > 0;
  const targetIndex = resolveTargetIndex(transcript, currentTime, followedId);
  const target = targetIndex >= 0 ? transcript[targetIndex] : undefined;
  const targetAllowed = !!target && canTranslate(mode, !!completedSentences[target.id]);

  const inFlight = useRef(new Set<number>());

  /** Asks for the sentence at `index` and the next untranslated ones, unless already known or on the way. */
  const fetchFrom = useCallback(
    (index: number) => {
      if (!lessonId) return;
      const busy = new Set([...pending, ...inFlight.current]);
      const batch = pickTranslateBatch(transcript, index, new Set(known.keys()), busy);
      if (!batch) return;
      const ids = batch.items.map((i) => i.id);
      // The ref blocks a second request at once; the state (for the loading look) follows a tick later,
      // so the effect below can call this.
      ids.forEach((x) => inFlight.current.add(x));
      Promise.resolve()
        .then(() => {
          setPending((p) => new Set([...p, ...ids]));
          return translateSentences({ lessonId, title, ...batch });
        })
        .then((items) => remember(items.map((t) => [t.id, t.vi] as [number, string])))
        .catch((e: { code?: string }) => {
          const message =
            e?.code === 'functions/resource-exhausted'
              ? 'AI credit used up, or the daily limit is reached.'
              : 'Could not translate. Turn VI off and on to try again.';
          // On every line of the batch, so the next line does not send the same call again.
          setErrors((prev) => new Map([...prev, ...ids.map((x) => [x, message] as const)]));
        })
        .finally(() => {
          ids.forEach((x) => inFlight.current.delete(x));
          setPending((p) => new Set([...p].filter((x) => !ids.includes(x))));
        });
    },
    [lessonId, title, transcript, known, pending, remember]
  );

  // One switch for the lesson. On: each line shows its Vietnamese as you reach it, and keeps it.
  // Off: every line hides it.
  const on = useSyncExternalStore(viOnStore.subscribe, viOnStore.get, () => false);
  const onViClick = useCallback(() => {
    setOpen(new Set());
    setErrors(new Map());
    viOnStore.set(!viOnStore.get());
  }, []);

  const lineId = viLineId(on, available, target, targetAllowed);
  if (lineId != null && !open.has(lineId)) setOpen(new Set(open).add(lineId));

  // Errors stay until VI is turned off and on, so a failure is not retried in a loop.
  useEffect(() => {
    if (lineId == null || !savedRead) return;
    const next = nextFetchIndex(transcript, targetIndex, new Set(known.keys()), new Set([...pending, ...errors.keys()]));
    if (next >= 0) fetchFrom(next);
  }, [lineId, savedRead, transcript, targetIndex, known, pending, errors, fetchFrom]);

  // "T" works like the VI button.
  useEffect(() => {
    if (!available) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'KeyT' || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.repeat) return;
      const el = document.activeElement;
      const field =
        el instanceof HTMLElement
          ? {
              tag: el.tagName,
              readOnly: el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement ? el.readOnly : false,
              editable: el.isContentEditable,
            }
          : null;
      if (takesTyping(field)) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      e.preventDefault();
      onViClick();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [available, onViClick]);

  const lines = useMemo(
    () => (open.size === 0 ? NO_LINES : translationLines(open, known, errors, mode, completedSentences)),
    [open, known, errors, mode, completedSentences]
  );

  const loading = lineId != null && !known.has(lineId) && pending.has(lineId);
  const viButton = useMemo<PlayerViButton | undefined>(
    () => (available ? { onClick: onViClick, active: on, loading } : undefined),
    [available, onViClick, on, loading]
  );

  // The sentence VI follows, so focus mode can show the same one in its caption.
  return { translationLines: lines, viButton, followSentence, viSentence: target };
}
