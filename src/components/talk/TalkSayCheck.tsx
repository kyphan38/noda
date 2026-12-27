'use client';

import { useState } from 'react';

import { useListen } from '@/hooks/useListen';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { MicButton } from '@/components/talk/MicButton';
import { cn } from '@/lib/utils';

/**
 * Say (or type) an answer, then hand the guesses to `onAnswer`. Listening uses
 * the browser where it works and Gemini on iPhone (see useListen).
 */
export function TalkSayCheck({ placeholder, big = false, onAnswer, onShow }: { placeholder: string; /** The one thing on the page: Check goes under the field, across the column. */ big?: boolean; onAnswer: (guesses: string[]) => void; onShow?: () => void }) {
  const rec = useListen();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const say = async () => {
    setError(null);
    const r = await rec.listen();
    if (r.heard.length === 0) setError(r.reason ?? 'No speech heard. Try again or type it.');
    else onAnswer(r.heard);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return setError('Type an answer first.');
        onAnswer([text]);
      }}
      className="space-y-1"
    >
      <div className="flex gap-2">
        <input
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          className={cn('min-w-0 flex-1 rounded-lg border border-gray-800 bg-transparent px-3 text-gray-100 placeholder:text-gray-600 focus:border-gray-500 focus:outline-none', big ? 'h-12 text-base' : 'py-2 text-sm max-md:h-11')}
        />
        <MicButton status={rec.status} onStart={() => void say()} onStop={rec.stop} className={big ? 'w-12' : undefined} />
        {!big && (
          <Button type="submit" className="h-auto px-3">
            Check
          </Button>
        )}
      </div>
      {rec.status !== 'idle' && <p className="text-xs text-gray-500">{rec.status === 'listening' ? 'Listening… tap the mic again when you are done.' : 'Checking…'}</p>}
      {error && <Notice>{error}</Notice>}
      {big && (
        <div className="mt-2 space-y-2.5">
          <Button type="submit" size="main" disabled={rec.status !== 'idle'}>
            Check
          </Button>
          {onShow && (
            <Button type="button" variant="quiet" size="second" disabled={rec.status !== 'idle'} onClick={onShow}>
              Show the answer
            </Button>
          )}
        </div>
      )}
    </form>
  );
}
