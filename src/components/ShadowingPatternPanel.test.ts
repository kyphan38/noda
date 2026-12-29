// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ShadowingPatternPanel } from './ShadowingPatternPanel';
import type { ShadowingPatternAnalysis } from '@/types';

const sampleAnalysis: ShadowingPatternAnalysis = {
  chunks: [
    {
      tokens: [
        { w: 'the', display: 'the', level: 'weak' },
        { w: 'manager', display: 'MANager', level: 'strong', linked: true },
      ],
      tone: 'fall',
      toneStrength: 'strong',
    },
  ],
  notes: [
    {
      type: 'linking',
      text: 'the manager',
      sounds: 'thuh-MAN-uh-jer',
      ipa: '/ðə ˈmænɪdʒər/',
      why: 'Blend the weak vowel directly into the stressed syllable.',
    },
  ],
};

function baseProps() {
  return {
    status: 'idle' as const,
    analysis: null,
    error: null,
    sentenceText: 'The manager stopped.',
    onAnalyze: vi.fn(),
    onClose: vi.fn(),
    autoAnalyze: false,
    autoStopped: false,
    onAutoAnalyzeChange: vi.fn(),
    known: {},
    onSetKnown: vi.fn(),
  };
}

describe('ShadowingPatternPanel', () => {
  afterEach(cleanup);

  it('renders idle state and triggers onAnalyze without bubbling click', () => {
    const parentClick = vi.fn();
    const props = baseProps();
    render(createElement('div', { onClick: parentClick }, createElement(ShadowingPatternPanel, props)));

    fireEvent.click(screen.getByRole('button', { name: 'Analyze with AI' }));
    expect(props.onAnalyze).toHaveBeenCalledTimes(1);
    expect(parentClick).not.toHaveBeenCalled();
  });

  it('renders checking, loading, error+Retry, and ready states safely', () => {
    const props = baseProps();
    const { rerender } = render(createElement(ShadowingPatternPanel, { ...props, status: 'checking' }));
    expect(screen.getByRole('img', { name: 'Checking' })).not.toBeNull();

    rerender(createElement(ShadowingPatternPanel, { ...props, status: 'loading' }));
    expect(screen.getByText(/Analyzing the audio/)).not.toBeNull();

    rerender(createElement(ShadowingPatternPanel, { ...props, status: 'error', error: 'Timed out' }));
    expect(screen.getByText('Timed out')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(props.onAnalyze).toHaveBeenCalledTimes(1);

    rerender(
      createElement(ShadowingPatternPanel, { ...props, status: 'ready', analysis: sampleAnalysis })
    );
    expect(screen.getByText('MANager')).not.toBeNull();
    expect(screen.getByText(/Blend the weak vowel/)).not.toBeNull();
  });

  it('handles unrenderable analysis without throwing and toggles Auto switch from stopped state', () => {
    const props = baseProps();
    render(
      createElement(ShadowingPatternPanel, {
        ...props,
        status: 'ready',
        analysis: { chunks: [], notes: [] } as unknown as ShadowingPatternAnalysis,
        autoAnalyze: true,
        autoStopped: true,
      })
    );

    expect(screen.getByText('Could not read the analysis result.')).not.toBeNull();
    fireEvent.click(screen.getByRole('switch'));
    expect(props.onAutoAnalyzeChange).toHaveBeenCalledWith(true);
  });

  it('folds a known sound into one line, and can show it again', () => {
    const props = { ...baseProps(), status: 'ready' as const, analysis: sampleAnalysis };
    const { rerender } = render(createElement(ShadowingPatternPanel, props));
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
    const key = props.onSetKnown.mock.calls[0][0] as string;
    expect(props.onSetKnown).toHaveBeenCalledWith(key, true);

    rerender(createElement(ShadowingPatternPanel, { ...props, known: { [key]: 0 } }));
    expect(screen.queryByText(/Blend the weak vowel/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '1 known sound' }));
    expect(screen.getByText(/Blend the weak vowel/)).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show again' }));
    expect(props.onSetKnown).toHaveBeenLastCalledWith(key, false);

    // Shown again, then marked again: it folds, the list does not stay open.
    rerender(createElement(ShadowingPatternPanel, props));
    rerender(createElement(ShadowingPatternPanel, { ...props, known: { [key]: 0 } }));
    expect(screen.queryByText(/Blend the weak vowel/)).toBeNull();
  });
});
