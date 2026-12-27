import { describe, expect, it } from 'vitest';
import { reviewCount, reviewText, reviewWhat, suggestLesson, suggestTalk, suggestWriting } from './today';
import type { TalkSession, TalkTopic } from './talk/types';
import { isLife, WRITE_GROUPS, WRITE_PROMPTS } from './write/prompts';
import type { Writing } from './write/types';

const NOW = Date.UTC(2026, 11, 25, 5);
const lesson = (id: string, lastAccessed: number, extra = {}) => ({ id, name: `Lesson ${id}`, lastAccessed, totalSentences: 4, ...extra });
const topic = (id: string) => ({ id, title: `Topic ${id}` }) as TalkTopic;
const talk = (topicId: string, startedAt: number, extra = {}) => ({ topicId, startedAt, turns: [{}], endedAt: startedAt + 1, closedAt: startedAt + 2, ...extra }) as unknown as TalkSession;

describe('suggestLesson', () => {
  it('takes the last opened one that is not finished or in Trash', () => {
    const s = suggestLesson([lesson('a', 1), lesson('b', 2), lesson('c', 3, { dictationDone: 4, shadowingDone: 4 }), lesson('d', 4, { isTrashed: true })]);
    expect(s).toEqual({ text: 'Lesson b', href: '/?lesson=lesson-b&id=b' });
  });
  it('knows when the lesson was started before', () => {
    expect(suggestLesson([lesson('a', 1, { dictationDone: 1 })]).going).toBe(true);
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
    expect(reviewText(6, 4, 4)).toBe('6 lines · 4 words · 4 mistakes');
    expect(reviewText(1, 0, 0)).toBe('1 line');
    expect(reviewText(0, 0, 0)).toBeNull();
  });
  it('never says the big number twice', () => {
    expect(reviewCount({ lines: [1, 2], words: [1], fixes: 3 })).toBe(6);
    expect(reviewWhat({ lines: [1, 2], words: [1], fixes: 0 })).toBe('2 lines · 1 word');
    expect(reviewWhat({ lines: [1, 2], words: [], fixes: 0 })).toBe('lines');
  });
});

describe('suggestWriting', () => {
  const piece = (over: Partial<Writing>) => ({ id: 'w-1', promptId: 'cafe', promptText: '', text: '', status: 'draft', updatedAt: 1, ...over }) as Writing;
  it('goes on with the last unfinished piece', () => {
    expect(suggestWriting([piece({ status: 'done', updatedAt: 9 }), piece({ id: 'w-2', promptId: 'dish', updatedAt: 5 })], NOW)).toEqual({ text: 'Food you miss', href: '/write/?id=w-2', going: true });
  });
  it('goes on with the next small part', () => {
    expect(suggestWriting([piece({ status: 'done', step: 0, help: 1 })], NOW)).toEqual({ text: 'A place you go to often, part 2', href: '/write/?prompt=cafe', going: true });
  });
  it('gives a task not written yet, from another group each day', () => {
    const first = suggestWriting([], NOW);
    const id = new URLSearchParams(first.href.split('?')[1]).get('prompt')!;
    expect(suggestWriting([piece({ promptId: id, status: 'done' })], NOW).href).not.toBe(first.href);
    const groupOf = (href: string) => WRITE_PROMPTS.find((p) => href.endsWith(`=${p.id}`))?.group;
    const groups = Array.from({ length: 27 }, (_, d) => groupOf(suggestWriting([], NOW + d * 86_400_000).href)!);
    for (let i = 1; i < groups.length; i++) expect(groups[i]).not.toBe(groups[i - 1]);
    expect(new Set(groups).size).toBe(WRITE_GROUPS.length);
    expect(groups.filter(isLife).length).toBe(9);
  });
  it('starts over when every task is written', () => {
    expect(suggestWriting(WRITE_PROMPTS.map((p) => piece({ promptId: p.id, status: 'done' })), NOW).href).toMatch(/prompt=/);
  });
});
