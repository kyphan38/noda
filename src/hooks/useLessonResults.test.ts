// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useLessonResults } from './useLessonResults';
import type { DictationRun } from '@/lib/dictation-run';
import type { AppMode, Sentence } from '@/types';

const transcript: Sentence[] = [1, 2].map((id) => ({ id, start: id, end: id + 1, text: `line ${id}` }));
const none = {};
const one = { 1: true };
const all = { 1: true, 2: true };
const run: DictationRun = { lines: { 1: { n: 1, words: {}, done: true } } };

function setup(over: Partial<{ appMode: AppMode; dictation: Record<number, boolean>; shadowing: Record<number, boolean> }> = {}) {
  const base = { lessonId: 'a' as string | null, isStarted: true, transcript, appMode: 'dictation' as AppMode, dictation: one as Record<number, boolean>, shadowing: none as Record<number, boolean>, dictationRunRef: { current: run }, ...over };
  let props = base;
  const h = renderHook((p: typeof base) => useLessonResults(p), { initialProps: props });
  const set = (next: Partial<typeof base>) => {
    props = { ...props, ...next };
    h.rerender(props);
  };
  return { h, set };
}

describe('useLessonResults', () => {
  afterEach(cleanup);

  it('opens when the last line of the tab is finished, with the run', () => {
    const { h, set } = setup();
    expect(h.result.current.results).toBeNull();
    set({ dictation: all });
    expect(h.result.current.results).toEqual({ mode: 'dictation', complete: false, run });
  });

  it('is "complete" only when both tabs are done', () => {
    const { h, set } = setup({ appMode: 'shadowing', dictation: all, shadowing: one });
    set({ shadowing: all });
    expect(h.result.current.results).toMatchObject({ mode: 'shadowing', complete: true });
  });

  it('opens once, and again only after a reset', () => {
    const { h, set } = setup();
    set({ dictation: all });
    act(() => h.result.current.closeResults());
    set({ dictation: one });
    set({ dictation: all });
    expect(h.result.current.results).toBeNull();
    set({ dictation: none });
    set({ dictation: one });
    set({ dictation: all });
    expect(h.result.current.results).not.toBeNull();
  });

  it('stays closed for a finished lesson that loads, and for Undo', () => {
    const { h, set } = setup();
    set({ lessonId: 'b' });
    set({ isStarted: false });
    set({ isStarted: true, dictation: all });
    expect(h.result.current.results).toBeNull();
    set({ dictation: none });
    set({ dictation: all });
    expect(h.result.current.results).toBeNull();
  });

  it('opens from More, and closes with the lesson', () => {
    const { h, set } = setup();
    act(() => h.result.current.showResults());
    expect(h.result.current.results).toMatchObject({ mode: 'dictation', complete: false });
    set({ lessonId: null });
    expect(h.result.current.results).toBeNull();
  });
});
