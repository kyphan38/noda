// noda - Pure filter and sort rules for the Listen library (no React, no Firebase).

export type LibraryStatusFilter =
  | 'all'
  | 'not_started'
  | 'in_progress'
  | 'need_dictation'
  | 'need_shadowing'
  | 'done';

export type LibraryLengthFilter = 'all' | 'short' | 'medium' | 'long';

export type LibrarySort = 'name' | 'newest' | 'recent' | 'shortest' | 'longest' | 'progress';

export type LibraryQuery = {
  search: string;
  status: LibraryStatusFilter;
  length: LibraryLengthFilter;
  sort: LibrarySort;
};

export type FilterableLesson = {
  name: string;
  dictationProgress: number;
  shadowingProgress: number;
  durationSec?: number;
  createdAt?: number;
  lastAccessed?: number;
};

export const STATUS_FILTER_OPTIONS: ReadonlyArray<{ value: LibraryStatusFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'not_started', label: 'Not started' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'need_dictation', label: 'Need dictation' },
  { value: 'need_shadowing', label: 'Need shadowing' },
  { value: 'done', label: 'Done' },
];

export const LENGTH_FILTER_OPTIONS: ReadonlyArray<{ value: LibraryLengthFilter; label: string }> = [
  { value: 'all', label: 'Any length' },
  { value: 'short', label: '<= 3 min' },
  { value: 'medium', label: '4-10 min' },
  { value: 'long', label: '> 10 min' },
];

export const SORT_OPTIONS: ReadonlyArray<{ value: LibrarySort; label: string }> = [
  { value: 'name', label: 'Name' },
  { value: 'newest', label: 'Newest' },
  { value: 'recent', label: 'Recent' },
  { value: 'shortest', label: 'Shortest' },
  { value: 'longest', label: 'Longest' },
  { value: 'progress', label: 'Progress' },
];

export function matchesStatusFilter(lesson: FilterableLesson, status: LibraryStatusFilter): boolean {
  const { dictationProgress: d, shadowingProgress: s } = lesson;
  if (status === 'all') return true;
  if (status === 'not_started') return d === 0 && s === 0;
  if (status === 'done') return d >= 100 && s >= 100;
  if (status === 'in_progress') return (d > 0 || s > 0) && !(d >= 100 && s >= 100);
  if (status === 'need_dictation') return s >= 100 && d < 100;
  return d >= 100 && s < 100;
}

export function matchesLengthFilter(lesson: FilterableLesson, length: LibraryLengthFilter): boolean {
  if (length === 'all') return true;
  if (!lesson.durationSec || lesson.durationSec <= 0) return false;
  // Match the rounded minute shown in lessonRowText.
  const mins = Math.max(1, Math.round(lesson.durationSec / 60));
  if (length === 'short') return mins <= 3;
  if (length === 'medium') return mins >= 4 && mins <= 10;
  return mins > 10;
}

const byName = (a: FilterableLesson, b: FilterableLesson) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });

export function compareLessons(a: FilterableLesson, b: FilterableLesson, sort: LibrarySort): number {
  if (sort === 'name') return byName(a, b);
  if (sort === 'newest') return (b.createdAt ?? 0) - (a.createdAt ?? 0) || byName(a, b);
  if (sort === 'recent') return (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0) || byName(a, b);
  if (sort === 'progress') {
    return b.dictationProgress + b.shadowingProgress - (a.dictationProgress + a.shadowingProgress) || byName(a, b);
  }
  const aHas = !!a.durationSec && a.durationSec > 0;
  const bHas = !!b.durationSec && b.durationSec > 0;
  if (aHas !== bHas) return aHas ? -1 : 1;
  if (aHas && bHas) {
    const diff = sort === 'shortest' ? a.durationSec! - b.durationSec! : b.durationSec! - a.durationSec!;
    if (diff !== 0) return diff;
  }
  return byName(a, b);
}

export function filterAndSortLessons<T extends FilterableLesson>(
  lessons: readonly T[],
  query: LibraryQuery
): T[] {
  const term = query.search.trim().toLowerCase();
  return lessons
    .filter((l) => {
      if (term && !l.name.toLowerCase().includes(term)) return false;
      if (!matchesStatusFilter(l, query.status)) return false;
      if (!matchesLengthFilter(l, query.length)) return false;
      return true;
    })
    .sort((a, b) => compareLessons(a, b, query.sort));
}

export function isLibraryFiltered(query: LibraryQuery): boolean {
  return query.search.trim() !== '' || query.status !== 'all' || query.length !== 'all';
}
