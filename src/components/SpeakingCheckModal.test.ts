// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { playRangeStore, setPlaybackStop, setRangePlayer } from '@/lib/lesson-session';
import type { Sentence, SpeakingAttempt } from '@/types';
import { SpeakingCheckModal } from './SpeakingCheckModal';

const mocks = vi.hoisted(() => ({ list: vi.fn(), check: vi.fn(), stop: vi.fn() }));
vi.mock('@/lib/db', () => ({ listSpeakingAttemptsFirestore: mocks.list, recordSoundChecks: () => Promise.resolve() }));
vi.mock('@/lib/speakingCheck', () => ({ requestSpeakingCheck: mocks.check }));
vi.mock('@/hooks/useVoiceRecorder', async () => {
  const { useState } = await import('react');
  return {
    useVoiceRecorder: () => {
      const [status, setStatus] = useState('idle');
      return {
        status,
        elapsedMs: 0,
        error: null,
        limitReached: false,
        start: async () => setStatus('recording'),
        stop: async () => {
          setStatus('idle');
          return new Blob(['voice']);
        },
        cancel: () => {},
      };
    },
  };
});

const transcript: Sentence[] = [
  { id: 1, text: 'I think it is a big deal.', start: 1, end: 3 },
  { id: 2, text: 'Pick it up and go.', start: 3, end: 5 },
];
const TEXT = 'I think it is a big deal. Pick it up and go.';

const attempt = (o: Partial<SpeakingAttempt> = {}): SpeakingAttempt => ({
  id: 'a',
  version: 1,
  segmentId: '1-2',
  sentenceIds: [1, 2],
  referenceText: TEXT,
  score: 83,
  band: 'good',
  parts: { words: 0.9, sounds: 0.5, delivery: 0.75, pace: 1 },
  wordIssues: [{ index: 1, kind: 'mispronounced', heard: 'sink', tip: 'Tongue out.' }],
  checks: [
    { id: 0, result: 'no', type: 'linking', text: 'pick it up', sounds: 'pi-ki-tup', via: '', why: 'Link it.', sentence: 1 },
    { id: 1, result: 'yes', type: 'linking', text: 'it is', sounds: 'i-tiz', via: '', why: 'Link.', sentence: 0 },
  ],
  criteria: { clarity: 4, stress: 4, intonation: 4 },
  delivery: [],
  fixes: [],
  learnerSeconds: 4,
  referenceSeconds: 4,
  model: 'm',
  createdAt: 1,
  ...o,
});

const play = vi.fn((start: number, end: number) => playRangeStore.set({ start, end }));
const onClose = vi.fn();
const open = async () => {
  render(createElement(SpeakingCheckModal, { lessonId: 'l', transcript, media: { mediaStoragePath: 'x' } as never, onClose }));
  await act(async () => {});
};
const record = async () => {
  await act(async () => fireEvent.click(document.querySelector('[data-speaking-record]')!));
};

describe('SpeakingCheckModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.list.mockResolvedValue([attempt()]);
    setRangePlayer(play);
    setPlaybackStop(() => {
      mocks.stop();
      playRangeStore.set(null);
    });
    Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} });
    Element.prototype.scrollIntoView = () => {};
  });
  afterEach(() => {
    cleanup();
    setRangePlayer(null);
    setPlaybackStop(null);
    playRangeStore.set(null);
  });

  it('shows the score, the sounds apart, and fixes that play their sentence', async () => {
    await open();
    const result = document.querySelector('[data-speaking-result]')!;
    expect(result.textContent).toContain('83');
    expect(result.textContent).toContain('1/2 sounds');
    const fixes = [...document.querySelectorAll('[data-speaking-fix]')];
    expect(fixes.map((f) => f.textContent)).toEqual(['think → "sink": Tongue out.', 'pick it up: Link it.']);
    fireEvent.click(fixes[1]);
    expect(play).toHaveBeenLastCalledWith(3, 5);
  });

  it('plays the whole part, stops on a second tap, and plays one sentence of the text', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Hear the original' }));
    expect(play).toHaveBeenLastCalledWith(1, 5);
    fireEvent.click(screen.getByRole('button', { name: 'Stop the original' }));
    expect(mocks.stop).toHaveBeenCalledTimes(1);
    fireEvent.click(document.querySelector('[data-speaking-sentence="0"]')!);
    expect(play).toHaveBeenLastCalledWith(1, 3);
  });

  it('stops the original when recording starts, and cannot play it into the mic', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Hear the original' }));
    await record();
    expect(mocks.stop).toHaveBeenCalledTimes(1);
    expect(playRangeStore.get()).toBeNull();
    play.mockClear();
    expect(document.querySelector('[data-speaking-hear]')).toBeNull();
    expect(document.querySelector('[data-speaking-fix]')).toBeNull();
    fireEvent.click(document.querySelector('[data-speaking-sentence="0"]')!);
    expect(play).not.toHaveBeenCalled();
  });

  it('can be closed while a check is running', async () => {
    mocks.check.mockReturnValue(new Promise(() => {}));
    await open();
    await record();
    await record();
    expect(screen.getByRole('status').textContent).toBe('Checking…');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('offers Send again for a lost connection, not for a take with no voice', async () => {
    mocks.check.mockRejectedValueOnce(Object.assign(new Error('We could not hear you, try again.'), { code: 'functions/failed-precondition' }));
    await open();
    await record();
    await record();
    expect(screen.getByRole('alert').textContent).toBe('We could not hear you, try again.');
    mocks.check.mockRejectedValueOnce(Object.assign(new Error(''), { code: 'functions/unavailable' }));
    await record();
    await record();
    expect(screen.getByRole('button', { name: 'Send again' })).not.toBeNull();
  });

  it('ignores results of a text that was edited since', async () => {
    mocks.list.mockResolvedValue([attempt({ referenceText: 'An older text.' })]);
    await open();
    expect(document.querySelector('[data-speaking-result]')).toBeNull();
    expect(document.querySelector('[data-speaking-summary]')!.textContent).toBe('0/1 parts');
  });

  it('keeps a result that came before the history', async () => {
    let load: (l: SpeakingAttempt[]) => void = () => {};
    mocks.list.mockReturnValue(new Promise((r) => (load = r)));
    mocks.check.mockResolvedValue(attempt({ id: 'new', score: 95, createdAt: 2 }));
    await open();
    await record();
    await record();
    await act(async () => load([attempt()]));
    const text = document.querySelector('[data-speaking-result]')!.textContent;
    expect(text).toContain('95');
    expect(text).toContain('Best 95 · 2 tries');
  });
});
