'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { plainTyping } from '@/components/write/WriteEditor';
import { NextBar, Note, wordField, type StepProps } from '@/components/words/WordParts';
import { requestWordUse } from '@/lib/db';
import { friendlyError } from '@/lib/talk/errors';
import { situationFor } from '@/lib/vocab/ask';
import { usesForm } from '@/lib/vocab/forms';
import type { WordUse } from '@/lib/vocab/types';

const MIN_WORDS = 4;
/** Same letter-word rule as functions/src/lib/wordUse.ts. */
const countWords = (s: string) => s.trim().split(/\s+/).filter((w) => /\p{L}/u.test(w)).length;

/**
 * Steps 3 and 4: a small scene, and one sentence of your own. In step 4 the word is not
 * named: it has to come back by itself. One fix alone before an example is shown.
 */
export function OwnSentenceStep({ word, onAnswered, onNext, onDrop }: StepProps) {
  const { base, meaning, forms, situations } = word.set;
  const [index] = useState(() => situationFor(word));
  const [named, setNamed] = useState(word.step !== 3);
  const [helped, setHelped] = useState(false);
  const [letter, setLetter] = useState(false);
  const [text, setText] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [first, setFirst] = useState<WordUse | null>(null);
  const [last, setLast] = useState<{ use: WordUse | null; pass: boolean } | null>(null);
  const words = countWords(text);
  const ready = words >= MIN_WORDS;

  const finish = (use: WordUse | null) => {
    const good = use?.verdict === 'good';
    const pass = good && !helped;
    setNamed(true);
    setLast({ use, pass });
    onAnswered({ pass, ...(good ? { own: text.trim() } : {}) });
  };
  const check = async () => {
    setError(null);
    if (!usesForm(text, forms)) {
      if (named) return setError(`Use “${base}” in it.`);
      // Another word may be fine too, but this one is the one to bring back.
      if (!letter) return setLetter(true);
      setNamed(true);
      return setHelped(true);
    }
    setChecking(true);
    try {
      const use = await requestWordUse(word.id, index, text.trim());
      if (use.verdict === 'good' || first) finish(use);
      else setFirst(use);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-[22px] leading-snug tracking-tight text-gray-100">{situations[index]}</p>
      <p className="text-sm text-gray-300">
        {named ? (
          <>
            Write one sentence for this, with <strong className="font-medium text-gray-100">{base}</strong> in it.
          </>
        ) : (
          <>Write one sentence for this. Use the word that means: {meaning}</>
        )}
      </p>
      {last ? (
        <>
          <p role="status" className="text-sm font-medium text-gray-100">
            {last.use?.verdict === 'good'
              ? last.pass && word.step === 3
                ? 'It works. This word is yours now.'
                : !last.pass
                  ? 'It works. Comes back tomorrow.'
                  : 'It works.'
              : last.use
                ? 'Not yet.'
                : 'Here is an example.'}
          </p>
          {text.trim() && (
            <div>
              <p className="text-xs text-gray-500">Yours</p>
              <p className="text-sm text-gray-400">{text.trim()}</p>
            </div>
          )}
          {last.use?.verdict !== 'good' && (
            <div>
              <p className="text-xs text-gray-500">For example</p>
              <p className="text-xl leading-snug text-gray-100">{last.use?.example || word.sentence || word.set.partners.join(' · ')}</p>
            </div>
          )}
          {(last.use?.why || (last.use?.verdict === 'good' && last.use.slip)) && (
            <div className="space-y-3 border-t border-gray-800 pt-3">
              {last.use?.why && <p className="text-sm text-gray-400">{last.use.why}</p>}
              {last.use?.verdict === 'good' && last.use.slip && (
                <Note label="One small thing">
                  <span className="text-gray-400 line-through">{last.use.slip.wrong}</span> → {last.use.slip.right}
                </Note>
              )}
            </div>
          )}
          <NextBar word={word} missed={!last.pass} onNext={onNext} onDrop={onDrop} />
        </>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void check();
          }}
        >
          <textarea
            autoFocus
            aria-label="Your sentence"
            rows={2}
            maxLength={300}
            value={text}
            disabled={checking}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (!checking && ready) void check();
              }
            }}
            {...plainTyping}
            className={`${wordField} resize-none leading-relaxed`}
          />
          {!ready && (
            <p className="text-xs text-gray-500 tabular-nums">
              {words}/{MIN_WORDS} words
            </p>
          )}
          {letter && !named && (
            <p role="status" className="text-sm text-gray-300">
              That may work too. The word here starts with “{base[0]}”.
            </p>
          )}
          {helped && <p className="text-sm text-gray-300">It was {base}. Write it with that word; it comes back tomorrow.</p>}
          {first && <Note label="Not quite. Look again and fix it">{first.hint}</Note>}
          <Notice>{error}</Notice>
          <div className="space-y-2.5">
            <Button type="submit" size="main" disabled={checking || !ready}>
              {checking ? <span className="breathe">Checking…</span> : 'Check'}
            </Button>
            <Button variant="quiet" size="second" disabled={checking} onClick={() => finish(first)}>
              Show the answer
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
