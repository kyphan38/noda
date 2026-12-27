'use client';

import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { fieldClass, plainTyping } from '@/components/write/WriteEditor';
import { requestWriteFix } from '@/lib/db';
import { answerFor, gapLeft, judgeCard, markedPieces, onlyThisSentence, openingText, outcomesAfter, ownCard, sameWords, type Card, type Verdict } from '@/lib/write/marks';
import type { CardResult, Outcome, WriteChannel } from '@/lib/write/types';

type Props = {
  card: Card;
  at: number;
  total: number;
  /** The rest of the text, around this sentence. */
  before: string;
  after: string;
  /** For the second look at a sentence fixed in another way. */
  task: string;
  channel?: WriteChannel;
  /** Free level: only the sentence is given, the place and the hint come on a tap. */
  free: boolean;
  onDone: (r: CardResult) => void;
};
/** fix: your turn. answer: compare. memory: the answer is hidden, write it once. end: how that went. */
/** works: fixed in another way, and correct. */
type Step = 'fix' | 'works' | 'answer' | 'memory' | 'end';

/** One sentence to fix: hints first, the answer only after a try or on Show. */
export function WriteCards({ card, at, total, before, after, task, channel, free, onDone }: Props) {
  const [step, setStep] = useState<Step>('fix');
  // On Free the place is not shown, so nothing is taken out.
  const [opening] = useState(() => (free ? { text: card.text, caret: null } : openingText(card)));
  /** The learner's own version, when it still has something to fix: from then on it is the one to work on. */
  const [own, setOwn] = useState<Card | null>(null);
  /** How the first marks were in that version. */
  const [firstTry, setFirstTry] = useState<Verdict[]>([]);
  const [checking, setChecking] = useState(false);
  const alive = useRef(true);
  const now = own ?? card;
  const more = !!(before.trim() || after.trim());
  const cut = opening.caret !== null && !own;
  const [text, setText] = useState(opening.text);
  const [mine, setMine] = useState(card.text);
  const [verdicts, setVerdicts] = useState<Verdict[]>([]);
  const [hints, setHints] = useState(!free);
  const [note, setNote] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const answer = answerFor(now);
  const untouched = cut && text.trim() === opening.text.trim();
  /** Puts the caret in the empty place: a tap on a phone lands anywhere. */
  const toGap = () => {
    if (step === 'fix' && untouched) field.current?.setSelectionRange(opening.caret, opening.caret);
  };
  /** To read only: with the English words in place of the [brackets]. */
  const shown = card.gaps.reduce((s, g) => s.replace(`[${g.vi}]`, g.en), answer);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (step === 'memory') field.current?.focus();
    if (step === 'fix' && opening.caret !== null) {
      field.current?.focus();
      field.current?.setSelectionRange(opening.caret, opening.caret);
    }
  }, [step, opening]);

  const first = (v: Verdict): Outcome => (v === 'right' ? 'self' : v === 'other' ? 'kept' : 'skipped');
  const end = (text: string, outcomes: Outcome[]) => onDone({ text: text.trim(), outcomes: own ? outcomesAfter(firstTry, outcomes) : outcomes });
  const toAnswer = (v: Verdict[], yours: string) => {
    setVerdicts(v);
    setMine(yours);
    setStep('answer');
  };
  /** Asks a reader about a sentence that is not the answer. Null: no reply, or this card is gone. */
  const secondLook = async (yours: string) => {
    setChecking(true);
    const left = await requestWriteFix({ before: card.text, answer: shown, sentence: yours, task, channel }).catch(() => null);
    if (alive.current) setChecking(false);
    return left;
  };
  const tryIt = async () => {
    if (untouched) return setNote('Write the missing part first.');
    if (gapLeft(now, text)) return setNote('Write the words in [brackets] in English.');
    setNote(null);
    const yours = onlyThisSentence(text.trim(), before, after);
    const v = judgeCard(now, yours);
    const right = v.every((x) => x === 'right');
    if (right && (own || sameWords(yours, shown))) return end(yours, v.map(first));
    // The second try, or nothing changed: time for the answer.
    if (own || sameWords(yours, card.text)) return toAnswer(v, yours);
    // Said in another way: only a reader can tell whether it is correct.
    const left = await secondLook(yours);
    if (!alive.current) return;
    if (!left) return right ? end(yours, v.map(first)) : toAnswer(v, yours);
    setFirstTry(v);
    setText(yours);
    if (left.length === 0) return setStep('works');
    setOwn(ownCard(yours, left));
    setHints(true);
  };
  const show = () => {
    setNote(null);
    // Nothing written yet: Skip must keep the sentence, not the one with a hole.
    toAnswer(now.marks.map(() => 'same'), untouched ? card.text : text);
  };
  /** The sentence is still wrong somewhere, or only different from the answer. */
  const wrong = verdicts.some((v) => v === 'same');
  const checkMemory = async () => {
    const yours = onlyThisSentence(text.trim(), before, after);
    const ended = (v: Verdict[]) => v.map((x, i): Outcome => (verdicts[i] === 'right' ? 'self' : x === 'right' ? 'memory' : 'shown'));
    const v = judgeCard(now, yours);
    if (!gapLeft(now, yours)) {
      if (ended(v).every((o) => o !== 'shown')) return end(yours, ended(v));
      // Remembered in other words: maybe correct too.
      const left = sameWords(yours, now.text) ? null : await secondLook(yours);
      if (!alive.current) return;
      if (left?.length === 0) return end(yours, ended(v.map(() => 'right')));
    }
    setMine(yours);
    setStep('end');
  };

  const pieces = markedPieces(now);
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
          {own
            ? `Good idea, ${now.marks.length === 1 ? 'one thing' : 'two things'} left. Fix the gray words in the box.`
            : now.marks.length === 0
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
              {now.marks.map((m, i) => (
                <li key={i}>
                  {now.marks.length > 1 && <span className="mr-1.5 text-gray-500">“{now.text.slice(m.at.start - now.sentence.start, m.at.end - now.sentence.start)}”</span>}
                  {m.hint}
                </li>
              ))}
            </ul>
          ) : (
            now.marks.length > 0 && (
              <Button variant="word" size="sm" className="-ml-2.5 max-md:h-9" onClick={() => setHints(true)}>
                Show a hint
              </Button>
            )
          )}
          {now.gaps.length > 0 && (
            <ul className="space-y-1 text-sm text-gray-400">
              {now.gaps.map((g, i) => (
                <li key={i}>
                  [{g.vi}] = <span className="font-medium text-gray-100">{g.en}</span>
                  {g.example && <span className="block text-xs text-gray-500">{g.example}</span>}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {step === 'works' && (
        <div className="space-y-3">
          <p className="text-sm font-medium text-gray-100">Yours works too.</p>
          <p className="text-base text-gray-100">{text}</p>
        </div>
      )}

      {(step === 'answer' || step === 'end') && (
        <div className="space-y-3">
          <p className="text-sm font-medium text-gray-100">{step === 'end' ? 'Not yet. Look at it once more.' : wrong ? 'Here is the answer' : 'Different from the answer. Yours may be fine too.'}</p>
          {(step === 'end' || mine.trim() !== now.text) && (
            <div>
              <p className="text-xs text-gray-500">Yours</p>
              <p className="text-base text-gray-300">{mine}</p>
            </div>
          )}
          {now.marks.length > 0 && (
            <div>
              <p className="text-xs text-gray-500">Answer</p>
              <p className="text-base text-gray-100">{shown}</p>
            </div>
          )}
          {now.marks.some((m) => m.why) && (
            <ul className="space-y-1 text-sm text-gray-400">
              {now.marks.map((m, i) => m.why && verdicts[i] !== 'right' && <li key={i}>{m.why}</li>)}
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
          readOnly={checking}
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
            <Button size="lg" className="px-5 max-md:h-11" disabled={!text.trim() || checking} onClick={() => void tryIt()}>
              {checking ? 'Checking…' : 'Check my fix'}
            </Button>
            {now.marks.length > 0 ? (
              <Button variant="word" size="lg" className="max-md:h-11" disabled={checking} onClick={show}>
                Show the answer
              </Button>
            ) : (
              <Button variant="word" size="lg" className="max-md:h-11" disabled={checking} onClick={() => onDone({ text: now.text, outcomes: [] })}>
                Skip
              </Button>
            )}
          </>
        )}
        {step === 'works' && (
          <Button size="lg" className="px-5 max-md:h-11" onClick={() => onDone({ text, outcomes: firstTry.map((v) => (v === 'same' ? 'kept' : 'self')) })}>
            Next
          </Button>
        )}
        {step === 'answer' && (
          <>
            <Button
              size="lg"
              className="px-5 max-md:h-11"
              onClick={() => {
                setText('');
                setStep('memory');
              }}
            >
              Write it from memory
            </Button>
            <Button variant="word" size="lg" className="max-md:h-11" onClick={() => end(mine.trim() || now.text, verdicts.map(first))}>
              {wrong ? 'Skip this one' : 'Keep mine'}
            </Button>
          </>
        )}
        {step === 'memory' && (
          <Button size="lg" className="px-5 max-md:h-11" disabled={!text.trim() || checking} onClick={() => void checkMemory()}>
            {checking ? 'Checking…' : 'Check'}
          </Button>
        )}
        {step === 'end' && (
          <Button size="lg" className="px-5 max-md:h-11" // The answer goes into the text, so the last version has no known mistake. A [bracket] is only ever filled by hand.
            onClick={() => end(now.gaps.length > 0 ? mine : answer, judgeCard(now, mine).map((x, i) => (verdicts[i] === 'right' ? 'self' : x === 'right' ? 'memory' : 'shown')))}>
            Next
          </Button>
        )}
      </div>
    </section>
  );
}
