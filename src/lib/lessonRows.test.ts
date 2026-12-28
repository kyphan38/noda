import { describe, expect, it } from 'vitest';
import { lessonRowsShallowEqual, mapLessonsToRows } from './lessonRows';
import { lessonDurationSec, lessonRowText } from './lessonRows';
import type { LessonRecord } from '@/lib/db';

const makeRecord = (overrides: Partial<LessonRecord> = {}): LessonRecord => ({
  id: 'l1',
  type: 'audio',
  name: 'Alpha',
  language: 'en',
  transcriptText: '',
  completedSentences: {},
  totalSentences: 10,
  createdAt: 1000,
  updatedAt: 1000,
  lastAccessed: 1000,
  ...overrides,
});

describe('lessonRows', () => {
  it('maps LessonRecords to rows, computes progress and media flags, and sorts case-insensitively', () => {
    const rows = mapLessonsToRows([
      makeRecord({ id: '2', name: 'beta', dictationDone: 5, shadowingDone: 2, youtubeVideoId: 'abc12345678', source: 'youtube', mediaType: 'video' }),
      makeRecord({ id: '1', name: 'Alpha', mediaPath: 'users/u/media/a.mp3', isTrashed: true, trashedAt: 500 }),
    ]);

    expect(rows.map((r) => r.id)).toEqual(['1', '2']);
    expect(rows[0]).toMatchObject({
      hasMedia: true,
      mediaType: 'audio',
      source: 'upload',
      isTrashed: true,
      trashedAt: 500,
    });
    expect(rows[1]).toMatchObject({
      dictationProgress: 50,
      shadowingProgress: 20,
      hasMedia: true,
      mediaType: 'video',
      source: 'youtube',
    });
  });

  it('puts the length before the progress, and leaves it out when unknown', () => {
    const none = { dictationProgress: 0, shadowingProgress: 0 };
    expect(lessonRowText({ ...none, durationSec: 494 })).toBe('8 min · Not started');
    expect(lessonRowText({ ...none, durationSec: 20 })).toBe('1 min · Not started');
    expect(lessonRowText({ dictationProgress: 38, shadowingProgress: 0, durationSec: 3900 })).toBe('65 min · Dictation 38% · Shadowing 0%');
    expect(lessonRowText({ ...none, durationSec: 0 })).toBe('Not started');
    expect(lessonRowText(none)).toBe('Not started');
  });

  it('takes the length from the last subtitle line', () => {
    expect(lessonDurationSec([{ end: 4 }, { end: 93.6 }])).toBe(94);
    expect(lessonDurationSec([])).toBe(0);
  });

  it('sees a new length as a changed row', () => {
    const rows = (durationSec?: number) => mapLessonsToRows([makeRecord({ durationSec })]) as unknown as Record<string, unknown>[];
    expect(lessonRowsShallowEqual(rows(), rows(60))).toBe(false);
  });

  it('compares row arrays shallowly across compare keys', () => {
    const a = mapLessonsToRows([makeRecord({ id: '1', name: 'Alpha', dictationDone: 2 })]);
    const b = mapLessonsToRows([makeRecord({ id: '1', name: 'Alpha', dictationDone: 2 })]);
    const c = mapLessonsToRows([makeRecord({ id: '1', name: 'Alpha', dictationDone: 3 })]);

    expect(lessonRowsShallowEqual(a as unknown as Record<string, unknown>[], b as unknown as Record<string, unknown>[])).toBe(true);
    expect(lessonRowsShallowEqual(a as unknown as Record<string, unknown>[], c as unknown as Record<string, unknown>[])).toBe(false);
    expect(lessonRowsShallowEqual(a as unknown as Record<string, unknown>[], [])).toBe(false);
  });
});
