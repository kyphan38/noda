'use client';

import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { plainTyping } from '@/components/write/WriteEditor';
import { NextBar, Note, SourceLine, wordField, type StepProps } from '@/components/words/WordParts';
import { decideItems, rememberCue } from '@/lib/vocab/ask';
import { isTyped } from '@/lib/vocab/forms';

/** Step 1: the word comes back from its sentence, typed, with no choices to pick from. */
export function Remember({ word, media, onAnswered, onNext, onDrop }: StepProps) {
  const [cue] = useState(() => rememberCue(word));
  const [typed, setTyped] = useState('');
  const [tries, setTries] = useState(0);
  const [done, setDone] = useState<'right' | 'missed' | null>(null);
  const finish = (pass: boolean) => {
    setDone(pass ? 'right' : 'missed');
    onAnswered({ pass });
  };
  const check = () => {
    if (!typed.trim()) return;
    // The second try has the first letter, so only the first one counts as remembered.
    if (isTyped(typed, [cue.answer, ...word.set.forms])) finish(tries === 0);
    else if (tries === 0) setTries(1);
    else finish(false);
  };
  return (
    <div className="space-y-4">
      {!done && <p className="text-sm text-gray-300">Which word is missing? Type it.</p>}
      <p className="text-base leading-relaxed text-gray-100">
        {cue.before}
        {done ? <strong className="font-semibold underline underline-offset-4">{cue.answer}</strong> : <span aria-label="missing word">____</span>}
        {cue.after}
      </p>
      <Note label="It means">{word.set.meaning}</Note>
      {done ? (
        <>
          {word.set.partners.length > 0 && <Note label="Goes with">{word.set.partners.join(' · ')}</Note>}
          {cue.before + cue.answer + cue.after !== word.sentence || media.has(word.lessonId ?? '') ? <SourceLine word={word} media={media} /> : null}
          <NextBar word={word} missed={done === 'missed'} onNext={onNext} onDrop={onDrop} />
        </>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            check();
          }}
        >
          <input autoFocus aria-label="The missing word" value={typed} onChange={(e) => setTyped(e.target.value)} autoCapitalize="off" {...plainTyping} className={wordField} />
          {tries > 0 && (
            <p role="status" className="text-sm text-gray-300">
              Not that one. It starts with “{cue.answer[0]}”.
            </p>
          )}
          <div className="flex gap-2">
            <Button type="submit" size="lg" className="flex-1" disabled={!typed.trim()}>
              Check
            </Button>
            <Button variant="quiet" size="lg" className="px-5" onClick={() => finish(false)}>
              Show the answer
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

/** Step 2: where does the word fit, and where does another word belong? */
export function Decide({ word, onAnswered, onNext, onDrop }: StepProps) {
  const [items] = useState(() => decideItems(word));
  const [picked, setPicked] = useState<number[]>([]);
  const [done, setDone] = useState(false);
  const pass = useMemo(() => items.every((x, i) => x.fits === picked.includes(i)), [items, picked]);
  return (
    <div className="space-y-4">
      <p className="text-base text-gray-100">
        Tap the sentences where <strong className="font-semibold">{word.set.base}</strong> fits. One or two are right.
      </p>
      <ul className="space-y-2">
        {items.map((x, i) => {
          const on = picked.includes(i);
          return (
            <li key={x.text}>
              <button
                type="button"
                aria-pressed={on}
                disabled={done}
                onClick={() => setPicked(on ? picked.filter((k) => k !== i) : [...picked, i])}
                className={`w-full rounded-lg border px-3 py-2.5 text-left text-sm leading-relaxed ${on ? 'border-gray-300 bg-gray-800 text-gray-100' : 'border-gray-800 text-gray-300'} ${done ? '' : 'hover:border-gray-500'}`}
              >
                {x.text}
                {done && (
                  <span className="mt-1 block text-xs text-gray-400">
                    <strong className="font-semibold text-gray-100">{x.fits ? 'Fits' : 'Does not fit'}</strong>
                    {on !== x.fits && ' · your answer was different'} · {x.why}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      {done ? (
        <>
          <Note label="The difference">{word.set.near.line}</Note>
          <NextBar word={word} missed={!pass} onNext={onNext} onDrop={onDrop} />
        </>
      ) : (
        <Button
          size="lg"
          className="w-full"
          disabled={picked.length === 0 || picked.length === items.length}
          onClick={() => {
            setDone(true);
            onAnswered({ pass });
          }}
        >
          Check
        </Button>
      )}
    </div>
  );
}
