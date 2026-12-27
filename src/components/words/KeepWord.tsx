'use client';

import { useEffect, useState } from 'react';

import { isKept, keepWord, type KeepResult } from '@/lib/db';
import type { NewWord } from '@/lib/vocab/collect';

const TEXT: Record<KeepResult, string> = {
  kept: 'Kept. It comes back tomorrow.',
  already: 'Kept',
  full: 'You are learning 30 words. Drop one in Review, Words first.',
  refused: 'This one cannot be kept.',
};

/** Keep: this word is worth thinking about again. Nothing looked up is added by itself. */
export function KeepWord({ word, className = '' }: { word: NewWord; className?: string }) {
  const [state, setState] = useState<KeepResult | 'saving' | 'failed' | null>(null);

  useEffect(() => {
    let alive = true;
    isKept(word.word)
      .then((k) => alive && k && setState((s) => s ?? 'already'))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [word.word]);

  if (state && state !== 'saving' && state !== 'failed') return <span role="status" className={`text-xs text-gray-400 ${className}`}>{TEXT[state]}</span>;
  return (
    <button
      type="button"
      disabled={state === 'saving'}
      onClick={() => {
        setState('saving');
        keepWord(word).then(setState, () => setState('failed'));
      }}
      className={`text-sm font-medium text-gray-100 max-md:-my-2 max-md:min-h-11 max-md:min-w-11 ${className}`}
    >
      {state === 'failed' ? 'Not saved. Try again' : 'Keep'}
    </button>
  );
}
