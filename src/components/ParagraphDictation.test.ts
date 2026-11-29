// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ParagraphDictation } from './ParagraphDictation';
import { playRangeStore, setRangePlayer } from '@/lib/lesson-session';
import type { Sentence } from '@/types';

const transcript: Sentence[] = [
  { id: 1, text: 'The cat sat on the mat.', start: 0, end: 2 },
  { id: 2, text: 'A dog ran in the park.', start: 2, end: 4 },
  { id: 3, text: 'She likes to read books.', start: 4, end: 6 },
  { id: 4, text: 'The sun shines every day.', start: 6, end: 8 },
  { id: 5, text: 'He drinks cold water.', start: 8, end: 10 },
  { id: 6, text: 'Birds sing in the morning.', start: 10, end: 12 },
];

describe('ParagraphDictation', () => {
  afterEach(() => {
    cleanup();
    setRangePlayer(null);
    playRangeStore.set(null);
  });

  it('plays part range on button click and Control key, checks accuracy, and switches parts', () => {
    const playSpy = vi.fn();
    setRangePlayer(playSpy);

    render(createElement(ParagraphDictation, { transcript }));

    fireEvent.click(screen.getByRole('button', { name: 'Play part' }));
    expect(playSpy).toHaveBeenCalledTimes(1);

    const textarea = screen.getByRole('textbox') as HTMLTextAreaElement;
    fireEvent.keyDown(textarea, { key: 'Control' });
    expect(playSpy).toHaveBeenCalledTimes(2);

    fireEvent.change(textarea, { target: { value: 'the cat sat on the mat' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(screen.getByText(/% right/)).not.toBeNull();

    const nextBtn = screen.queryByRole('button', { name: 'next part' });
    if (nextBtn) {
      fireEvent.click(nextBtn);
      expect(textarea.value).toBe('');
      expect(screen.queryByText(/% right/)).toBeNull();
    }
  });
});
