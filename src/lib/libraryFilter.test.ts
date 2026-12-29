import { describe, expect, it } from 'vitest';
import {
  compareLessons,
  filterAndSortLessons,
  isLibraryFiltered,
  matchesLengthFilter,
  matchesStatusFilter,
  type FilterableLesson,
} from '@/lib/libraryFilter';

const make = (name: string, extra: Partial<FilterableLesson> = {}): FilterableLesson => ({
  name,
  dictationProgress: 0,
  shadowingProgress: 0,
  ...extra,
});

describe('libraryFilter', () => {
  it('filters lessons by progress status', () => {
    const fresh = make('Fresh');
    const bothPartial = make('BothPartial', { dictationProgress: 20, shadowingProgress: 10 });
    const dictOnly = make('DictOnly', { dictationProgress: 100, shadowingProgress: 0 });
    const shadOnly = make('ShadOnly', { dictationProgress: 20, shadowingProgress: 100 });
    const done = make('Done', { dictationProgress: 100, shadowingProgress: 100 });

    expect(matchesStatusFilter(fresh, 'all')).toBe(true);
    expect(matchesStatusFilter(fresh, 'not_started')).toBe(true);
    expect(matchesStatusFilter(dictOnly, 'not_started')).toBe(false);

    expect(matchesStatusFilter(fresh, 'in_progress')).toBe(false);
    expect(matchesStatusFilter(bothPartial, 'in_progress')).toBe(true);
    expect(matchesStatusFilter(dictOnly, 'in_progress')).toBe(true);
    expect(matchesStatusFilter(shadOnly, 'in_progress')).toBe(true);
    expect(matchesStatusFilter(done, 'in_progress')).toBe(false);

    expect(matchesStatusFilter(fresh, 'need_dictation')).toBe(false);
    expect(matchesStatusFilter(bothPartial, 'need_dictation')).toBe(false);
    expect(matchesStatusFilter(dictOnly, 'need_dictation')).toBe(false);
    expect(matchesStatusFilter(shadOnly, 'need_dictation')).toBe(true);
    expect(matchesStatusFilter(done, 'need_dictation')).toBe(false);

    expect(matchesStatusFilter(fresh, 'need_shadowing')).toBe(false);
    expect(matchesStatusFilter(bothPartial, 'need_shadowing')).toBe(false);
    expect(matchesStatusFilter(dictOnly, 'need_shadowing')).toBe(true);
    expect(matchesStatusFilter(shadOnly, 'need_shadowing')).toBe(false);
    expect(matchesStatusFilter(done, 'need_shadowing')).toBe(false);

    expect(matchesStatusFilter(done, 'done')).toBe(true);
    expect(matchesStatusFilter(dictOnly, 'done')).toBe(false);
  });

  it('filters lessons by rounded minute length buckets', () => {
    const unknown = make('Unknown');
    const zero = make('Zero', { durationSec: 0 });
    const shortEdge = make('ShortEdge', { durationSec: 209 }); // rounds to 3 min
    const medLow = make('MedLow', { durationSec: 211 }); // rounds to 4 min
    const medHigh = make('MedHigh', { durationSec: 629 }); // rounds to 10 min
    const longLow = make('LongLow', { durationSec: 631 }); // rounds to 11 min

    expect(matchesLengthFilter(unknown, 'all')).toBe(true);
    expect(matchesLengthFilter(unknown, 'short')).toBe(false);
    expect(matchesLengthFilter(zero, 'short')).toBe(false);

    expect(matchesLengthFilter(shortEdge, 'short')).toBe(true);
    expect(matchesLengthFilter(shortEdge, 'medium')).toBe(false);

    expect(matchesLengthFilter(medLow, 'short')).toBe(false);
    expect(matchesLengthFilter(medLow, 'medium')).toBe(true);
    expect(matchesLengthFilter(medHigh, 'medium')).toBe(true);
    expect(matchesLengthFilter(medHigh, 'long')).toBe(false);

    expect(matchesLengthFilter(longLow, 'medium')).toBe(false);
    expect(matchesLengthFilter(longLow, 'long')).toBe(true);
  });

  it('sorts across all modes with unknown lengths last and alphabetical tie-breaking', () => {
    const items = [
      make('Charlie', { durationSec: 300, createdAt: 100, lastAccessed: 200, dictationProgress: 50, shadowingProgress: 50 }),
      make('alpha', { durationSec: 60, createdAt: 300, lastAccessed: 100, dictationProgress: 100, shadowingProgress: 80 }),
      make('Bravo', { durationSec: 0, createdAt: 300, lastAccessed: 500, dictationProgress: 50, shadowingProgress: 50 }),
      make('Delta', { durationSec: 600, createdAt: 200, lastAccessed: 300, dictationProgress: 0, shadowingProgress: 0 }),
    ];

    expect([...items].sort((a, b) => compareLessons(a, b, 'name')).map((x) => x.name)).toEqual([
      'alpha',
      'Bravo',
      'Charlie',
      'Delta',
    ]);
    expect([...items].sort((a, b) => compareLessons(a, b, 'newest')).map((x) => x.name)).toEqual([
      'alpha',
      'Bravo',
      'Delta',
      'Charlie',
    ]);
    expect([...items].sort((a, b) => compareLessons(a, b, 'recent')).map((x) => x.name)).toEqual([
      'Bravo',
      'Delta',
      'Charlie',
      'alpha',
    ]);
    expect([...items].sort((a, b) => compareLessons(a, b, 'shortest')).map((x) => x.name)).toEqual([
      'alpha',
      'Charlie',
      'Delta',
      'Bravo',
    ]);
    expect([...items].sort((a, b) => compareLessons(a, b, 'longest')).map((x) => x.name)).toEqual([
      'Delta',
      'Charlie',
      'alpha',
      'Bravo',
    ]);
    expect([...items].sort((a, b) => compareLessons(a, b, 'progress')).map((x) => x.name)).toEqual([
      'alpha',
      'Bravo',
      'Charlie',
      'Delta',
    ]);
  });

  it('combines search, status, length, and sort and detects active filters', () => {
    const items = [
      make('China tariffs', { durationSec: 600, dictationProgress: 100, shadowingProgress: 0 }),
      make('China factories', { durationSec: 180, dictationProgress: 100, shadowingProgress: 0 }),
      make('China history', { durationSec: 180, dictationProgress: 100, shadowingProgress: 100 }),
      make('Willpower tips', { durationSec: 180, dictationProgress: 100, shadowingProgress: 0 }),
    ];
    const query = {
      search: ' china ',
      status: 'need_shadowing' as const,
      length: 'short' as const,
      sort: 'shortest' as const,
    };
    expect(filterAndSortLessons(items, query).map((x) => x.name)).toEqual(['China factories']);
    expect(isLibraryFiltered(query)).toBe(true);
    expect(isLibraryFiltered({ search: '  ', status: 'all', length: 'all', sort: 'newest' })).toBe(false);
    expect(isLibraryFiltered({ search: '', status: 'done', length: 'all', sort: 'name' })).toBe(true);
    expect(isLibraryFiltered({ search: '', status: 'all', length: 'long', sort: 'name' })).toBe(true);
  });
});
