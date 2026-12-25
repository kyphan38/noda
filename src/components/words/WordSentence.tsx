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
      <p className="text-base leading-relaxed text-gray-100">{situations[index]}</p>
      <p className="text-sm text-gray-300">
        {named ? (
          <>
            Write one sentence for this, with <strong className="font-semibold text-gray-100">{base}</strong> in it.
          </>
        ) : (
          <>Write one sentence for this. Use the word that means: {meaning}</>
        )}
      </p>
      {last ? (
        <>
          {text.trim() && <Note label="You wrote">{text.trim()}</Note>}
          {last.use && <Note label={last.use.verdict === 'good' ? 'It works' : 'Not yet'}>{last.use.why}</Note>}
          {last.use?.verdict === 'good' && last.use.slip && (
            <Note label="One small thing">
              {last.use.slip.wrong} → {last.use.slip.right}
            </Note>
          )}
          {last.use?.verdict !== 'good' && <Note label="For example">{last.use?.example || word.sentence || word.set.partners.join(' · ')}</Note>}
          {last.pass && word.step === 3 && <p className="text-sm font-medium text-gray-100">This word is yours now.</p>}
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
                if (!checking && text.trim().split(/\s+/).length >= MIN_WORDS) void check();
              }
            }}
            {...plainTyping}
            className={`${wordField} resize-none leading-relaxed`}
          />
          {letter && !named && (
            <p role="status" className="text-sm text-gray-300">
              That may work too. The word here starts with “{base[0]}”.
            </p>
          )}
          {helped && <p className="text-sm text-gray-300">It was {base}. Write it with that word; it comes back tomorrow.</p>}
          {first && <Note label="Not quite. Look again and fix it">{first.hint}</Note>}
          <Notice>{error}</Notice>
          <div className="flex gap-2">
            <Button type="submit" size="lg" className="flex-1" disabled={checking || text.trim().split(/\s+/).length < MIN_WORDS}>
              {checking ? <span className="breathe">Checking…</span> : 'Check'}
            </Button>
            <Button variant="quiet" size="lg" className="px-5" disabled={checking} onClick={() => finish(first)}>
              Show the answer
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
