'use client';

import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { plainTyping } from '@/components/write/WriteEditor';
import { NextBar, Note, SourceLine, wordField, type StepProps } from '@/components/words/WordParts';
import { decideItems, rememberCue } from '@/lib/vocab/ask';
import { isTyped } from '@/lib/vocab/forms';

type RememberOutcome = 'right' | 'hint' | 'missed' | 'shown';

/** Step 1: the word comes back from its sentence, typed, with no choices to pick from. */
export function Remember({ word, media, onAnswered, onNext, onDrop }: StepProps) {
  const [cue] = useState(() => rememberCue(word));
  const [typed, setTyped] = useState('');
  const [tries, setTries] = useState(0);
  const [outcome, setOutcome] = useState<RememberOutcome | null>(null);
  const done = outcome !== null;
  const finish = (pass: boolean, next: RememberOutcome) => {
    if (outcome !== null) return;
    setOutcome(next);
    onAnswered({ pass });
  };
  const check = () => {
    if (!typed.trim()) return;
    // The second try has the first letter, so only the first one counts as remembered.
    if (isTyped(typed, [cue.answer, ...word.set.forms])) finish(tries === 0, tries === 0 ? 'right' : 'hint');
    else if (tries === 0) setTries(1);
    else finish(false, 'missed');
  };
  return (
    <div className="space-y-4">
      {!done && <p className="text-sm text-gray-300">Which word is missing? Type it.</p>}
      {done && (
        <p role="status" className="text-sm font-medium text-gray-100">
          {outcome === 'right'
            ? 'Right'
            : outcome === 'hint'
              ? 'Right with a hint. Comes back tomorrow.'
              : outcome === 'shown'
                ? 'Here is the answer'
                : 'Not quite'}
        </p>
      )}
      <p className="text-[22px] leading-snug tracking-tight text-gray-100">
        {cue.before}
        {done ? <strong className="font-medium">{cue.answer}</strong> : <span aria-label="missing word">____</span>}
        {cue.after}
      </p>
      {done ? (
        <>
          {outcome === 'missed' && typed.trim() && (
            <div>
              <p className="text-xs text-gray-500">Yours</p>
              <p className="text-sm text-gray-400">{typed.trim()}</p>
            </div>
          )}
          <div className="space-y-3 border-t border-gray-800 pt-3">
            <Note label="It means">{word.set.meaning}</Note>
            {word.set.partners.length > 0 && <Note label="Goes with">{word.set.partners.join(' · ')}</Note>}
            {cue.before + cue.answer + cue.after !== word.sentence || media.has(word.lessonId ?? '') ? <SourceLine word={word} media={media} /> : null}
          </div>
          <NextBar word={word} missed={outcome !== 'right'} onNext={onNext} onDrop={onDrop} />
        </>
      ) : (
        <>
          <Note label="It means">{word.set.meaning}</Note>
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
            <div className="space-y-2.5">
              <Button type="submit" size="main" disabled={!typed.trim()}>
                Check
              </Button>
              <Button variant="quiet" size="second" onClick={() => finish(false, 'shown')}>
                Show the answer
              </Button>
            </div>
          </form>
        </>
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
      <p className="text-lg leading-snug text-gray-100">
        Tap the sentences where <strong className="font-medium">{word.set.base}</strong> fits. One or two are right.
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
                    <strong className="font-medium text-gray-100">{x.fits ? 'Fits' : 'Does not fit'}</strong>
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
          <div className="space-y-3 border-t border-gray-800 pt-3">
            <p role="status" className="text-sm font-medium text-gray-100">{pass ? 'Right' : 'Not quite'}</p>
            <Note label="The difference">{word.set.near.line}</Note>
          </div>
          <NextBar word={word} missed={!pass} onNext={onNext} onDrop={onDrop} />
        </>
      ) : (
        <Button
          size="main"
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
