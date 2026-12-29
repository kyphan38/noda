import { describe, expect, it } from 'vitest';
import {
  SUGGEST_LESSON_NAMES_BATCH,
  chunkLessonsForNaming,
  extractSrtExcerpt,
  isGenericLessonName,
  resolveUniqueRenames,
  revalidateBatchRows,
} from '@/lib/lessonName';
import {
  MAX_NAME_BATCH,
  buildAudioNamePrompt,
  buildBatchNamePrompt,
  checkSuggestNamesRequest,
  cleanSuggestedName,
  extractTranscriptExcerpt,
  parseAudioName,
  parseBatchNames,
} from '../../functions/src/lib/lessonName';

describe('lesson naming client helpers', () => {
  it('keeps batch size in sync with Cloud Functions', () => {
    expect(SUGGEST_LESSON_NAMES_BATCH).toBe(MAX_NAME_BATCH);
  });

  it('flags generic download and recording names', () => {
    const generic = [
      '',
      '   ',
      '12',
      '2026-12-29',
      '20260501_143022',
      'Download_4',
      'Download_9',
      'video 2',
      'IMG_1234',
      'VID_20250101_123456',
      'New Recording 3',
      'Voice Memo',
      'Screen Recording 2026-12-29',
      'Untitled',
      'clip-01',
      'audio (2)',
      'lesson 1',
      'copy of video 2',
      'snaptik_7349182734',
      'a1b2c3d4e5f6',
      'Track 03',
      'ep_05',
      'Download_7.mp3',
    ];
    for (const name of generic) {
      expect(isGenericLessonName(name), `expected generic: "${name}"`).toBe(true);
    }
  });

  it('keeps descriptive titles as non-generic', () => {
    const real = [
      "how china's export machine is beating tariffs",
      'how to build extreme willpower',
      'learning from different generations 6 minute english (1)',
      'Video marketing tips',
      'Audio engineering basics',
      "The technology transforming China's factories",
      'Lesson learned from incidents',
    ];
    for (const name of real) {
      expect(isGenericLessonName(name), `expected non-generic: "${name}"`).toBe(false);
    }
  });

  it('strips SRT metadata and caps length without splitting words', () => {
    const srt = [
      'WEBVTT',
      '',
      '1',
      '00:00:00,000 --> 00:00:03,500',
      '<i>Hello</i> world from the podcast.',
      '',
      '2',
      '00:00:03,600 --> 00:00:07,000',
      '{\\an8}Today we discuss global supply chains.',
    ].join('\n');
    expect(extractSrtExcerpt(srt)).toBe('Hello world from the podcast. Today we discuss global supply chains.');
    expect(extractTranscriptExcerpt(srt)).toBe('Hello world from the podcast. Today we discuss global supply chains.');

    const longText = 'word '.repeat(700);
    const capped = extractSrtExcerpt(longText, 120);
    expect(capped.length).toBeLessThanOrEqual(120);
    expect(capped.endsWith('word')).toBe(true);
  });

  it('chunks text lessons in groups of 15 and isolates audio-only lessons', () => {
    const lessons = [
      ...Array.from({ length: 17 }, (_, i) => ({ id: `t${i}`, totalSentences: 10 })),
      { id: 'a1', totalSentences: 0 },
      { id: 'a2', totalSentences: 0 },
    ];
    const batches = chunkLessonsForNaming(lessons);
    expect(batches).toHaveLength(4);
    expect(batches[0]).toHaveLength(15);
    expect(batches[1]).toHaveLength(2);
    expect(batches[2]).toEqual([{ id: 'a1', audioOnly: true }]);
    expect(batches[3]).toEqual([{ id: 'a2', audioOnly: true }]);
  });

  it('resolves unique renames without colliding with untouched or sibling names', () => {
    const all = [
      { id: '1', name: 'Download_1' },
      { id: '2', name: 'Download_2' },
      { id: '3', name: 'Existing topic' },
    ];
    const renames = resolveUniqueRenames(
      [
        { id: '1', currentName: 'Download_1', nextName: 'Existing topic' },
        { id: '2', currentName: 'Download_2', nextName: 'Existing topic' },
        { id: '3', currentName: 'Existing topic', nextName: 'Existing topic' },
      ],
      all
    );
    expect(renames).toEqual([
      { id: '1', name: 'Existing topic (1)' },
      { id: '2', name: 'Existing topic (2)' },
    ]);
  });

  it('revalidates batch row conflicts when names change', () => {
    const f1 = new File(['a'], 'Download_1.mp3', { type: 'audio/mpeg' });
    const f2 = new File(['b'], 'Download_2.mp3', { type: 'audio/mpeg' });
    const rows = [
      { name: 'Taken', media: f1, transcript: null, error: null },
      { name: 'Unique', media: f2, transcript: null, error: null },
    ];
    const first = revalidateBatchRows(rows, ['taken'], () => null);
    expect(first[0].error).toBe('Name already in use');
    expect(first[1].error).toBeNull();

    const fixed = revalidateBatchRows(
      [{ ...first[0], name: 'Fresh title' }, first[1]],
      ['taken'],
      () => null
    );
    expect(fixed[0].error).toBeNull();
    expect(fixed[1].error).toBeNull();
  });
});

describe('lesson naming server helpers', () => {
  it('validates suggestLessonNames requests', () => {
    const ok = checkSuggestNamesRequest({
      items: [
        { id: 'a', lessonId: 'lesson_1' },
        { id: 'b', excerpt: '1\n00:00:00,000 --> 00:00:02,000\nSome spoken words here.' },
      ],
    });
    expect(ok.items).toHaveLength(2);
    expect(ok.items[1].excerpt).toBe('Some spoken words here.');

    expect(() => checkSuggestNamesRequest({ items: [] })).toThrow();
    expect(() => checkSuggestNamesRequest({ items: [{ id: 'bad/id', lessonId: 'l1' }] })).toThrow();
    expect(() => checkSuggestNamesRequest({ items: [{ id: 'a' }] })).toThrow();
    expect(() =>
      checkSuggestNamesRequest({
        items: [
          { id: 'a', lessonId: 'l1' },
          { id: 'a', lessonId: 'l2' },
        ],
      })
    ).toThrow();
  });

  it('builds prompts matching the example style without em dashes', () => {
    const batch = buildBatchNamePrompt([{ id: 'x1', excerpt: 'Talking about tariffs and factories.' }]);
    expect(batch).toContain('[x1] Talking about tariffs and factories.');
    expect(batch).toContain("How China's export machine is beating tariffs");
    expect(batch).not.toContain('\u2014');

    const audio = buildAudioNamePrompt('Download_9');
    expect(audio).toContain('Download_9');
    expect(audio).not.toContain('\u2014');
  });

  it('cleans and parses suggested names strictly', () => {
    expect(cleanSuggestedName(`  "How tariffs affect trade."  `)).toBe('How tariffs affect trade');
    expect(cleanSuggestedName(`AI shifts${String.fromCharCode(0x2014)}what comes next`)).toBe(
      'AI shifts, what comes next'
    );
    expect(
      parseBatchNames(
        JSON.stringify({
          items: [
            { id: '2', name: 'Second topic.' },
            { id: '1', name: '"First topic"' },
          ],
        }),
        ['1', '2']
      )
    ).toEqual([
      { id: '1', name: 'First topic' },
      { id: '2', name: 'Second topic' },
    ]);
    expect(() => parseBatchNames(JSON.stringify({ items: [{ id: '1', name: 'Only one' }] }), ['1', '2'])).toThrow();
    expect(parseAudioName(JSON.stringify({ name: '  Why sleep matters. ' }))).toBe('Why sleep matters');
    expect(() => parseAudioName(JSON.stringify({ name: '   ' }))).toThrow();
  });
});
