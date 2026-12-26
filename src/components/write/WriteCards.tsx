'use client';

import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { fieldClass, plainTyping } from '@/components/write/WriteEditor';
import { answerFor, gapLeft, judgeCard, markedPieces, openingText, type Card, type Verdict } from '@/lib/write/marks';
import type { CardResult, Outcome } from '@/lib/write/types';

type Props = {
  card: Card;
  at: number;
  total: number;
  /** The text has other sentences too. */
  more: boolean;
  /** Free level: only the sentence is given, the place and the hint come on a tap. */
  free: boolean;
  onDone: (r: CardResult) => void;
};
/** fix: your turn. answer: compare. memory: the answer is hidden, write it once. end: how that went. */
type Step = 'fix' | 'answer' | 'memory' | 'end';

/** One sentence to fix: hints first, the answer only after a try or on Show. */
export function WriteCards({ card, at, total, more, free, onDone }: Props) {
  const [step, setStep] = useState<Step>('fix');
  // On Free the place is not shown, so nothing is taken out.
  const [opening] = useState(() => (free ? { text: card.text, caret: null } : openingText(card)));
  const cut = opening.caret !== null;
  const [text, setText] = useState(opening.text);
  const [mine, setMine] = useState(card.text);
  const [verdicts, setVerdicts] = useState<Verdict[]>([]);
  const [hints, setHints] = useState(!free);
  const [note, setNote] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const answer = answerFor(card);
  const untouched = cut && text.trim() === opening.text.trim();
  /** Puts the caret in the empty place: a tap on a phone lands anywhere. */
  const toGap = () => {
    if (step === 'fix' && untouched) field.current?.setSelectionRange(opening.caret, opening.caret);
  };
  /** To read only: with the English words in place of the [brackets]. */
  const shown = card.gaps.reduce((s, g) => s.replace(`[${g.vi}]`, g.en), answer);

  useEffect(() => {
    if (step === 'memory') field.current?.focus();
    if (step === 'fix' && opening.caret !== null) {
      field.current?.focus();
      field.current?.setSelectionRange(opening.caret, opening.caret);
    }
  }, [step, opening]);

  const first = (v: Verdict): Outcome => (v === 'right' ? 'self' : v === 'other' ? 'kept' : 'skipped');
  const tryIt = () => {
    if (untouched) return setNote('Write the missing part first.');
    if (gapLeft(card, text)) return setNote('Write the words in [brackets] in English.');
    const v = judgeCard(card, text);
    if (v.every((x) => x === 'right')) return onDone({ text: text.trim(), outcomes: v.map(first) });
    setNote(null);
    setVerdicts(v);
    setMine(text);
    setStep('answer');
  };
  const show = () => {
    setVerdicts(card.marks.map(() => 'same'));
    // Nothing written yet: Skip must keep the sentence, not the one with a hole.
    setMine(untouched ? card.text : text);
    setNote(null);
    setStep('answer');
  };
  /** The sentence is still wrong somewhere, or only different from the answer. */
  const wrong = verdicts.some((v) => v === 'same');
  const checkMemory = () => {
    const v = judgeCard(card, text);
    const outcomes = v.map((x, i): Outcome => (verdicts[i] === 'right' ? 'self' : x === 'right' ? 'memory' : 'shown'));
    if (outcomes.every((o) => o !== 'shown') && !gapLeft(card, text)) return onDone({ text: text.trim(), outcomes });
    setMine(text);
    setStep('end');
  };

  const pieces = markedPieces(card);
  const sentence = (
    <p className="text-base leading-relaxed text-gray-100">
      {pieces.map((p, i) =>
        p.marked && hints ? (
          <mark key={i} className="rounded-sm bg-gray-700 px-0.5 text-gray-100">
            {p.text}
          </mark>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </p>
  );

  return (
    <section aria-label={`Sentence ${at + 1} of ${total}`} className="space-y-4">
      <p className="text-xs text-gray-500 tabular-nums">
        Sentence {at + 1} of {total} to fix
      </p>
      {step === 'fix' && (
        <p className="text-sm text-gray-300">
          {card.marks.length === 0
            ? 'Write the sentence again in the box, with the English word.'
            : cut
              ? 'The gray words do not sound right. We took them out of the box. Say that part in another way.'
              : hints
              ? 'The gray words have a mistake. Fix them in the box yourself first.'
              : 'There is a mistake in this sentence. Fix it in the box yourself first.'}
        </p>
      )}

      {step === 'fix' && (
        <>
          {sentence}
          {hints ? (
            <ul className="space-y-1 text-sm text-gray-400">
              {card.marks.map((m, i) => (
                <li key={i}>
                  {card.marks.length > 1 && <span className="mr-1.5 text-gray-500">“{card.text.slice(m.at.start - card.sentence.start, m.at.end - card.sentence.start)}”</span>}
                  {m.hint}
                </li>
              ))}
            </ul>
          ) : (
            card.marks.length > 0 && (
              <Button variant="word" size="sm" className="-ml-2.5 max-md:h-9" onClick={() => setHints(true)}>
                Show a hint
              </Button>
            )
          )}
          {card.gaps.length > 0 && (
            <ul className="space-y-1 text-sm text-gray-400">
              {card.gaps.map((g, i) => (
                <li key={i}>
                  [{g.vi}] = <span className="font-medium text-gray-100">{g.en}</span>
                  {g.example && <span className="block text-xs text-gray-500">{g.example}</span>}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {(step === 'answer' || step === 'end') && (
        <div className="space-y-3">
          <p className="text-sm font-medium text-gray-100">{step === 'end' ? 'Not yet. Look at it once more.' : wrong ? 'Here is the answer' : 'Different from the answer. Yours may be fine too.'}</p>
          {(step === 'end' || mine.trim() !== card.text) && (
            <div>
              <p className="text-xs text-gray-500">Yours</p>
              <p className="text-base text-gray-300">{mine}</p>
            </div>
          )}
          {card.marks.length > 0 && (
            <div>
              <p className="text-xs text-gray-500">Answer</p>
              <p className="text-base text-gray-100">{shown}</p>
            </div>
          )}
          {card.marks.some((m) => m.why) && (
            <ul className="space-y-1 text-sm text-gray-400">
              {card.marks.map((m, i) => m.why && verdicts[i] !== 'right' && <li key={i}>{m.why}</li>)}
            </ul>
          )}
        </div>
      )}

      {step === 'memory' && <p className="text-sm text-gray-400">The answer is hidden now. Write the sentence once from memory, so it stays with you.</p>}

      {more && (step === 'fix' || step === 'memory') && <p className="text-xs text-gray-500">Write only this sentence. The rest of your text stays as it is.</p>}

      {(step === 'fix' || step === 'memory') && (
        <textarea
          key={step}
          ref={field}
          aria-label="Your sentence"
          rows={3}
          value={text}
          onClick={toGap}
          onChange={(e) => setText(e.target.value)}
          {...plainTyping}
          className={`${fieldClass} field-sizing-content resize-none`}
        />
      )}
      <Notice>{note}</Notice>

      <div className="flex flex-wrap items-center gap-2">
        {step === 'fix' && (
          <>
            <Button size="lg" className="px-5" disabled={!text.trim()} onClick={tryIt}>
              Check my fix
            </Button>
            {card.marks.length > 0 ? (
              <Button variant="word" size="lg" onClick={show}>
                Show the answer
              </Button>
            ) : (
              <Button variant="word" size="lg" onClick={() => onDone({ text: card.text, outcomes: [] })}>
                Skip
              </Button>
            )}
          </>
        )}
        {step === 'answer' && (
          <>
            <Button
              size="lg"
              className="px-5"
              onClick={() => {
                setText('');
                setStep('memory');
              }}
            >
              Write it from memory
            </Button>
            <Button variant="word" size="lg" onClick={() => onDone({ text: mine.trim() || card.text, outcomes: verdicts.map(first) })}>
              {wrong ? 'Skip this one' : 'Keep mine'}
            </Button>
          </>
        )}
        {step === 'memory' && (
          <Button size="lg" className="px-5" disabled={!text.trim()} onClick={checkMemory}>
            Check
          </Button>
        )}
        {step === 'end' && (
          <Button size="lg" className="px-5" // The answer goes into the text, so the last version has no known mistake. A [bracket] is only ever filled by hand.
            onClick={() => onDone({ text: card.gaps.length > 0 ? mine.trim() : answer, outcomes: judgeCard(card, mine).map((x, i) => (verdicts[i] === 'right' ? 'self' : x === 'right' ? 'memory' : 'shown')) })}>
            Next
          </Button>
        )}
      </div>
    </section>
  );
}
