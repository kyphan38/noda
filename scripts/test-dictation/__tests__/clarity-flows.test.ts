// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { TalkMistake } from '@/lib/talk/mistake-bank';
import type { TalkPhrase } from '@/lib/talk/types';
import type { ReadyWord } from '@/lib/vocab/types';

/** Verifies requirement counters, Show answer exits, and outcome hierarchy across Words Review and Speak. */

const saveMistakes = vi.fn(async (rows: TalkMistake[]) => void rows);
const mistakes: TalkMistake[] = [
  {
    pattern: 'article',
    hits: 3,
    cleanStreak: 1,
    graduated: false,
    examples: [{ wrong: 'I fixed bug', right: 'I fixed the bug', why: 'Bug is one known thing.', sessionId: 's1', at: 1 }],
    updatedAt: 1,
  },
];

vi.mock('@/lib/talk/store', () => ({
  getTalkStore: () => ({
    listMistakes: async () => mistakes,
    saveMistakes,
    speech: async () => ({ transcript: '', seconds: 0, points: [], model: '', fixes: [] }),
  }),
}));

vi.mock('@/lib/talk/speak', () => ({ speak: vi.fn(), stopSpeaking: vi.fn() }));
vi.mock('@/lib/db', () => ({ requestWordUse: vi.fn() }));
vi.mock('@/hooks/useVoiceRecorder', () => ({
  useVoiceRecorder: () => ({
    status: 'idle' as const,
    elapsedMs: 0,
    error: null,
    start: async () => false,
    stop: async () => null,
    cancel: () => {},
  }),
}));

const { Remember, Decide } = await import('@/components/words/WordRecall');
const { OwnSentenceStep } = await import('@/components/words/WordSentence');
const { TalkDrill } = await import('@/components/talk/TalkDrill');
const { TalkWarmup } = await import('@/components/talk/TalkWarmup');

afterEach(() => {
  cleanup();
  saveMistakes.mockClear();
});

const wordFixture: ReadyWord = {
  id: 'rollback',
  word: 'rollback',
  sentence: 'We did a quick rollback after the bad deploy.',
  source: 'lesson',
  step: 0,
  due: 0,
  fails: 0,
  misses: 0,
  asked: 0,
  mine: [],
  createdAt: 0,
  set: {
    base: 'rollback',
    meaning: 'return to an earlier working version',
    forms: ['rollback', 'rollbacks'],
    partners: ['quick rollback'],
    near: { word: 'revert', line: 'revert is a single commit; rollback moves the whole release.' },
    items: [
      { text: 'We triggered a ____ after errors spiked.', fits: true, why: 'Moves the release back.' },
      { text: 'She cooked a ____ for dinner.', fits: false, why: 'Not a food item.' },
      { text: 'The ____ took five minutes.', fits: true, why: 'Fits as a release action.' },
    ],
    situations: ['A release breaks checkout.', 'Database migration failed.', 'Tell your manager what you did.'],
  },
};

const noopMedia = new Map();

describe('WordRecall Remember', () => {
  it('shows Right and passes on the first try', () => {
    const onAnswered = vi.fn();
    render(createElement(Remember, { word: wordFixture, media: noopMedia, onAnswered, onNext: () => {}, onDrop: () => {} }));
    fireEvent.change(screen.getByLabelText('The missing word'), { target: { value: 'rollback' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(screen.getByText('Right')).toBeTruthy();
    expect(onAnswered).toHaveBeenCalledWith({ pass: true });
    expect(screen.queryByText('Yours')).toBeNull();
  });

  it('explains that a hint answer comes back tomorrow and marks pass false', () => {
    const onAnswered = vi.fn();
    render(createElement(Remember, { word: wordFixture, media: noopMedia, onAnswered, onNext: () => {}, onDrop: () => {} }));
    const input = screen.getByLabelText('The missing word');
    fireEvent.change(input, { target: { value: 'wrong' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(screen.getByText(/It starts with “r”/)).toBeTruthy();

    fireEvent.change(input, { target: { value: 'rollback' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(screen.getByText('Right with a hint. Comes back tomorrow.')).toBeTruthy();
    expect(onAnswered).toHaveBeenCalledWith({ pass: false });
  });

  it('shows Not quite and Yours after two misses', () => {
    const onAnswered = vi.fn();
    render(createElement(Remember, { word: wordFixture, media: noopMedia, onAnswered, onNext: () => {}, onDrop: () => {} }));
    const input = screen.getByLabelText('The missing word');
    fireEvent.change(input, { target: { value: 'first' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    fireEvent.change(input, { target: { value: 'second' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(screen.getByText('Not quite')).toBeTruthy();
    expect(screen.getByText('Yours')).toBeTruthy();
    expect(screen.getByText('second')).toBeTruthy();
    expect(onAnswered).toHaveBeenCalledWith({ pass: false });
  });

  it('shows Here is the answer without Yours when Show the answer is clicked', () => {
    const onAnswered = vi.fn();
    render(createElement(Remember, { word: wordFixture, media: noopMedia, onAnswered, onNext: () => {}, onDrop: () => {} }));
    fireEvent.change(screen.getByLabelText('The missing word'), { target: { value: 'partial' } });
    fireEvent.click(screen.getByRole('button', { name: 'Show the answer' }));
    expect(screen.getByText('Here is the answer')).toBeTruthy();
    expect(screen.queryByText('Yours')).toBeNull();
    expect(onAnswered).toHaveBeenCalledWith({ pass: false });
  });
});

describe('WordRecall Decide', () => {
  it('shows a clear verdict after Check', () => {
    const onAnswered = vi.fn();
    render(createElement(Decide, { word: wordFixture, media: noopMedia, onAnswered, onNext: () => {}, onDrop: () => {} }));
    fireEvent.click(screen.getByRole('button', { name: /cooked a ____/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(screen.getByText('Not quite')).toBeTruthy();
    expect(onAnswered).toHaveBeenCalledWith({ pass: false });
  });
});

describe('OwnSentenceStep', () => {
  it('shows letter-word count requirement and enables Check at 4 real words', () => {
    const onAnswered = vi.fn();
    render(createElement(OwnSentenceStep, { word: { ...wordFixture, step: 2 }, media: noopMedia, onAnswered, onNext: () => {}, onDrop: () => {} }));
    const box = screen.getByLabelText('Your sentence');
    const check = screen.getByRole('button', { name: 'Check' }) as HTMLButtonElement;

    expect(screen.getByText('0/4 words')).toBeTruthy();
    expect(check.disabled).toBe(true);

    fireEvent.change(box, { target: { value: '1 2 3 4' } });
    expect(screen.getByText('0/4 words')).toBeTruthy();
    expect(check.disabled).toBe(true);

    fireEvent.change(box, { target: { value: 'We did a rollback' } });
    expect(screen.queryByText(/\/4 words/)).toBeNull();
    expect(check.disabled).toBe(false);
  });

  it('shows Here is an example when Show the answer is clicked', () => {
    const onAnswered = vi.fn();
    render(createElement(OwnSentenceStep, { word: { ...wordFixture, step: 2 }, media: noopMedia, onAnswered, onNext: () => {}, onDrop: () => {} }));
    fireEvent.click(screen.getByRole('button', { name: 'Show the answer' }));
    expect(screen.getByText('Here is an example.')).toBeTruthy();
    expect(screen.getByText('For example')).toBeTruthy();
    expect(onAnswered).toHaveBeenCalledWith({ pass: false });
  });
});

describe('TalkDrill', () => {
  const phrases: TalkPhrase[] = [{ id: 'p0', text: 'wrap up', ipa: '', meaning: 'finish the last part', example: 'No blank here.', setIndex: 0 }];

  it('lets the user reveal the answer without typing', () => {
    render(createElement(TalkDrill, { phrases, onDone: () => {} }));
    expect(screen.getByText('Say or type the phrase')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Show answer' }));
    expect(screen.getByText('Here is the answer')).toBeTruthy();
    expect(screen.getByText('wrap up')).toBeTruthy();
    expect(screen.queryByText('Yours')).toBeNull();
  });

  it('shows Yours alongside the target phrase on a wrong typed answer', () => {
    render(createElement(TalkDrill, { phrases, onDone: () => {} }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'finish up' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(screen.getByText('Not quite')).toBeTruthy();
    expect(screen.getByText('Yours')).toBeTruthy();
    expect(screen.getByText('finish up')).toBeTruthy();
    expect(screen.getByText('wrap up')).toBeTruthy();
  });
});

describe('TalkWarmup', () => {
  it('shows the answer, resets streak, and strikes the wrong sentence', async () => {
    render(createElement(TalkWarmup, { onDone: () => {} }));
    await waitFor(() => screen.getByText('I fixed bug'));
    fireEvent.click(screen.getByRole('button', { name: 'Show the answer' }));
    expect(screen.getByText('Here is the answer')).toBeTruthy();
    expect(screen.getByText('I fixed the bug')).toBeTruthy();
    expect(screen.getByText('I fixed bug').className).toContain('line-through');
    expect(saveMistakes).toHaveBeenCalledTimes(1);
    expect(saveMistakes.mock.calls[0][0][0].cleanStreak).toBe(0);
  });

  it('shows Yours and saves once on a wrong typed answer', async () => {
    render(createElement(TalkWarmup, { onDone: () => {} }));
    await waitFor(() => screen.getByText('I fixed bug'));
    fireEvent.change(screen.getByPlaceholderText('The right words'), { target: { value: 'I fixed a bug' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(screen.getByText('Not quite')).toBeTruthy();
    expect(screen.getByText('Yours')).toBeTruthy();
    expect(screen.getByText('I fixed a bug')).toBeTruthy();
    expect(saveMistakes).toHaveBeenCalledTimes(1);
  });
});
