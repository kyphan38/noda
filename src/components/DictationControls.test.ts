// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { DictationControls } from './DictationControls';
import type { Sentence } from '@/types';

const sentence: Sentence = { id: 1, text: 'The cat sat on the mat.', start: 0, end: 2 };

describe('DictationControls', () => {
  afterEach(cleanup);

  it('focuses hidden textarea on desktop when active and srOnly input when completed', () => {
    const onChange = vi.fn();
    const onKeyDown = vi.fn();

    const { rerender, container } = render(
      createElement(DictationControls, {
        sentence,
        isActive: true,
        dictationInput: '',
        isCompleted: false,
        onDictationChange: onChange,
        onDictationKeyDown: onKeyDown,
        isMobile: false,
      })
    );

    const ta = container.querySelector('[data-dictation-input]') as HTMLTextAreaElement;
    expect(ta).not.toBeNull();
    expect(document.activeElement).toBe(ta);

    rerender(
      createElement(DictationControls, {
        sentence,
        isActive: true,
        dictationInput: 'the cat sat on the mat',
        isCompleted: true,
        onDictationChange: onChange,
        onDictationKeyDown: onKeyDown,
        isMobile: false,
      })
    );

    const sr = container.querySelector('[aria-label="Press Enter to continue"]') as HTMLInputElement;
    expect(sr).not.toBeNull();
    expect(document.activeElement).toBe(sr);
  });

  it('mobile Hint button triggers Tab keydown and preserves focus on mobile input', () => {
    const onChange = vi.fn();
    const onKeyDown = vi.fn();

    const { container } = render(
      createElement(DictationControls, {
        sentence,
        isActive: true,
        dictationInput: 'the',
        isCompleted: false,
        onDictationChange: onChange,
        onDictationKeyDown: onKeyDown,
        isMobile: true,
      })
    );

    const input = container.querySelector('[data-dictation-input]') as HTMLInputElement;
    const hintBtn = container.querySelector('[data-dictation-hint]') as HTMLButtonElement;
    expect(document.activeElement).toBe(input);

    fireEvent.mouseDown(hintBtn);
    fireEvent.click(hintBtn);

    expect(onKeyDown).toHaveBeenCalledTimes(1);
    expect(onKeyDown.mock.calls[0][0].key).toBe('Tab');
    expect(document.activeElement).toBe(input);
  });

  it('gaps mode syncs auto-filled given words silently without recording misses', () => {
    const onChange = vi.fn();
    const onKeyDown = vi.fn();
    // "cat" is a content word (given), "the" is weak (hidden). Start with "cat" first:
    const s: Sentence = { id: 2, text: 'Cat in the hat', start: 0, end: 2 };

    render(
      createElement(DictationControls, {
        sentence: s,
        isActive: true,
        dictationInput: '',
        isCompleted: false,
        onDictationChange: onChange,
        onDictationKeyDown: onKeyDown,
        gaps: true,
      })
    );

    expect(onChange).toHaveBeenCalledWith(s, 'cat ', { silent: true });
  });
});
