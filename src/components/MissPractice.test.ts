// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MissPractice } from './MissPractice';

const row = { n: 1, text: 'A dog ran in the park.', start: 0, end: 1, at: 0, lessonId: 'l', lessonName: 'Lesson', sentenceId: 2 };
const lesson = { name: 'Lesson', url: 'blob:x', youtube: false, videoId: null };

function open() {
  const onRight = vi.fn();
  render(createElement(MissPractice, { row, lesson, onClose: vi.fn(), onRight }));
  const write = (text: string) => {
    fireEvent.change(screen.getByRole('textbox'), { target: { value: text } });
    fireEvent.click(screen.getByText('Check'));
  };
  return { onRight, write };
}

describe('MissPractice', () => {
  afterEach(cleanup);

  it('is clean when right at the first try', () => {
    const { onRight, write } = open();
    write('a dog ran in the park');
    expect(onRight).toHaveBeenCalledWith('clean');
  });

  it('shows the right words, hides the missed ones, and then counts as helped', () => {
    const { onRight, write } = open();
    write('a dog run in the park');
    expect(onRight).not.toHaveBeenCalled();
    expect(screen.getByRole('status').textContent).toContain('A dog ___ in the park.');
    write('a dog ran in the park');
    expect(onRight).toHaveBeenCalledWith('helped');
  });

  it('counts as helped after seeing the text', () => {
    const { onRight, write } = open();
    fireEvent.click(screen.getByText('show text'));
    write('a dog ran in the park');
    expect(onRight).toHaveBeenCalledWith('helped');
  });
});
