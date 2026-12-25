import { describe, expect, it } from 'vitest';
import { reviewText, suggestLesson, suggestTalk } from './today';
import type { TalkSession, TalkTopic } from './talk/types';

const NOW = Date.UTC(2026, 11, 25, 5);
const lesson = (id: string, lastAccessed: number, extra = {}) => ({ id, name: `Lesson ${id}`, lastAccessed, totalSentences: 4, ...extra });
const topic = (id: string) => ({ id, title: `Topic ${id}` }) as TalkTopic;
const talk = (topicId: string, startedAt: number, extra = {}) => ({ topicId, startedAt, turns: [{}], endedAt: startedAt + 1, closedAt: startedAt + 2, ...extra }) as unknown as TalkSession;

describe('suggestLesson', () => {
  it('takes the last opened one that is not finished or in Trash', () => {
    const s = suggestLesson([lesson('a', 1), lesson('b', 2), lesson('c', 3, { dictationDone: 4, shadowingDone: 4 }), lesson('d', 4, { isTrashed: true })]);
    expect(s).toEqual({ text: 'Lesson b', href: '/?lesson=lesson-b&id=b' });
  });
  it('falls back to the library', () => {
    expect(suggestLesson([])).toEqual({ text: 'Add your first lesson', href: '/?view=listen' });
    expect(suggestLesson([lesson('a', 1, { dictationDone: 4, shadowingDone: 4 })]).text).toBe('Pick a lesson');
  });
});

describe('suggestTalk', () => {
  it('continues a talk left halfway', () => {
    const s = suggestTalk([topic('a'), topic('b')], [talk('b', NOW - 9, { endedAt: undefined, closedAt: undefined })], NOW);
    expect(s.href).toBe('/talk/?topic=b');
  });
  it('takes the topic talked about longest ago', () => {
    expect(suggestTalk([topic('a'), topic('b')], [talk('a', 5), talk('b', 3), talk('b', 9)], NOW).text).toBe('Topic a');
    expect(suggestTalk([topic('a'), topic('b')], [talk('a', 5)], NOW).text).toBe('Topic b');
  });
  it('offers a built-in topic when none is saved', () => {
    expect(suggestTalk([], [], NOW).href).toMatch(/^\/talk\/#preset=/);
  });
});

describe('reviewText', () => {
  it('names what waits', () => {
    expect(reviewText(8, 4)).toBe('8 lines · 4 mistakes');
    expect(reviewText(1, 0)).toBe('1 line');
    expect(reviewText(0, 0)).toBeNull();
  });
});
