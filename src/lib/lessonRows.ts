import { donePercent } from '@/lib/lessonLayout';
import type { LessonRecord } from '@/lib/db';
import type { LessonSource } from '@/types';

/** The lesson to go on with, and three more under "Recent". */
export const RECENT_LESSON_COUNT = 4;

/** How far a lesson is, in words. */
export function lessonProgressText({ dictationProgress: d, shadowingProgress: s }: { dictationProgress: number; shadowingProgress: number }): string {
  if (d === 0 && s === 0) return 'Not started';
  if (d >= 100 && s >= 100) return 'Done';
  return `Dictation ${d}% · Shadowing ${s}%`;
}

/** The quiet line of a lesson row: its length, then how far it is. */
export function lessonRowText(lesson: { dictationProgress: number; shadowingProgress: number; durationSec?: number }): string {
  const progress = lessonProgressText(lesson);
  if (!lesson.durationSec) return progress;
  return `${Math.max(1, Math.round(lesson.durationSec / 60))} min · ${progress}`;
}

/** Length of a lesson in seconds: where its last subtitle line ends. */
export function lessonDurationSec(sentences: readonly { end: number }[]): number {
  return Math.round(sentences.reduce((max, s) => Math.max(max, s.end), 0));
}

export interface LessonRow {
  id: string;
  name: string;
  language: string;
  folderId?: string | null;
  sortKey?: number;
  dictationProgress: number;
  shadowingProgress: number;
  durationSec?: number;
  totalSentences: number;
  isTrashed: boolean;
  hasMedia: boolean;
  mediaType: 'audio' | 'video';
  source: LessonSource;
  createdAt?: number;
  lastAccessed?: number;
  trashedAt?: number;
}

export const LESSON_ROW_COMPARE_KEYS = [
  'id',
  'name',
  'language',
  'folderId',
  'sortKey',
  'dictationProgress',
  'shadowingProgress',
  'durationSec',
  'totalSentences',
  'isTrashed',
  'hasMedia',
  'mediaType',
  'createdAt',
  'lastAccessed',
  'trashedAt',
] as const;

export function lessonRowsShallowEqual(
  a: readonly Record<string, unknown>[],
  b: readonly Record<string, unknown>[]
): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    for (const key of LESSON_ROW_COMPARE_KEYS) {
      if (x[key] !== y[key]) return false;
    }
  }
  return true;
}

export function mapLessonsToRows(lessons: LessonRecord[]): LessonRow[] {
  const rows: LessonRow[] = lessons.map((l) => ({
    id: l.id,
    name: l.name,
    language: 'en',
    folderId: l.folderId ?? null,
    sortKey: l.sortKey,
    // Counts from the small lesson doc; pre-split docs still carry the maps.
    dictationProgress: donePercent(l.dictationDone, l.completedSentences, l.totalSentences),
    shadowingProgress: donePercent(l.shadowingDone, l.progress?.shadowing?.completed, l.totalSentences),
    durationSec: l.durationSec,
    totalSentences: l.totalSentences ?? 0,
    isTrashed: !!l.isTrashed,
    hasMedia: !!(l.mediaUrl || l.mediaPath || l.mediaFile || l.youtubeVideoId),
    mediaType: l.mediaType ?? 'audio',
    source: l.source ?? 'upload',
    createdAt: l.createdAt,
    lastAccessed: l.lastAccessed,
    trashedAt: l.trashedAt,
  }));
  rows.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  return rows;
}
