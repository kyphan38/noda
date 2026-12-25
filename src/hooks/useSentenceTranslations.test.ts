// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { viOnStore } from '@/lib/lesson-session';
import type { AppMode, CompletedSentences } from '@/types';
import { useSentenceTranslations } from './useSentenceTranslations';

const { translateSentences } = vi.hoisted(() => ({ translateSentences: vi.fn() }));
vi.mock('@/lib/db', () => ({ listLessonTranslations: async () => [], translateSentences }));

const transcript = Array.from({ length: 40 }, (_, i) => ({ id: i + 1, text: `Line ${i + 1}.`, start: i * 2, end: i * 2 + 2 }));
let lesson = 0;

function open(mode: AppMode = 'listen') {
  // A new lesson per test: translations are kept per lesson for the visit.
  const lessonId = `lesson-${++lesson}`;
  const base = { lessonId, title: 'T', transcript, mode, currentTime: 1, completedSentences: {} as CompletedSentences };
  const h = renderHook((p: Partial<typeof base>) => useSentenceTranslations({ ...base, ...p }), { initialProps: {} });
  return { ...h, press: () => act(() => h.result.current.viButton!.onClick()), shown: () => [...h.result.current.translationLines.keys()] };
}

describe('useSentenceTranslations', () => {
  beforeEach(() => {
    viOnStore.set(false);
    translateSentences.mockReset();
    translateSentences.mockImplementation(async ({ items }: { items: { id: number }[] }) => items.map((i) => ({ id: i.id, vi: `vi ${i.id}` })));
  });
  afterEach(cleanup);

  it('makes no call and shows nothing while off', async () => {
    const t = open();
    await act(async () => {});
    expect(t.shown()).toEqual([]);
    expect(translateSentences).not.toHaveBeenCalled();
  });

  it('shows each line as it is reached, and hides all with one press', async () => {
    const t = open();
    t.press();
    await waitFor(() => expect(t.result.current.translationLines.get(1)).toEqual({ status: 'ready', vi: 'vi 1' }));
    t.rerender({ currentTime: 3 });
    expect(t.shown()).toEqual([1, 2]);
    expect(t.result.current.viButton!.active).toBe(true);
    expect(translateSentences).toHaveBeenCalledTimes(1);
    t.press();
    expect(t.shown()).toEqual([]);
    expect(t.result.current.viButton!.active).toBe(false);
  });

  it('asks for the next lines before they are needed', async () => {
    const t = open();
    t.press();
    await waitFor(() => expect(t.result.current.translationLines.get(1)?.status).toBe('ready'));
    t.rerender({ currentTime: 31 }); // line 16: 21 is five ahead
    await waitFor(() => expect(translateSentences).toHaveBeenCalledTimes(2));
    expect(translateSentences.mock.calls[1][0].items[0].id).toBe(21);
  });

  it('does not repeat a failed call until VI is turned off and on', async () => {
    translateSentences.mockRejectedValueOnce({ code: 'functions/internal' });
    const t = open();
    t.press();
    await waitFor(() => expect(t.result.current.translationLines.get(1)?.status).toBe('error'));
    t.rerender({ currentTime: 3 });
    await act(async () => {});
    expect(translateSentences).toHaveBeenCalledTimes(1);
    t.press();
    t.press();
    await waitFor(() => expect(t.result.current.translationLines.get(2)?.status).toBe('ready'));
  });

  it('waits in Dictation until the line is typed right', async () => {
    const t = open('dictation');
    t.press();
    await act(async () => {});
    expect(t.shown()).toEqual([]);
    expect(translateSentences).not.toHaveBeenCalled();
    t.rerender({ completedSentences: { 1: true } });
    await waitFor(() => expect(t.shown()).toEqual([1]));
  });
});
