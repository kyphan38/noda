'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { WriteRemember } from '@/components/write/WriteRemember';
import { scoreOf } from '@/lib/write/marks';
import { ownWords, paragraphs, partAfter, redoOffer, withPrior } from '@/lib/write/progress';
import { taskOf } from '@/lib/write/prompts';
import type { Writing } from '@/lib/write/types';

/** The finished piece, one line of numbers, and the first version beside a rewrite. */
export function WriteDone({ piece, before, parts, onNext, onAgain }: { piece: Writing; before?: Writing; /** This part and the ones before it. */ parts: Writing[]; onNext: () => void; onAgain: (part?: number) => void }) {
  const [copied, setCopied] = useState(false);
  const outline = taskOf(piece)?.outline;
  const score = scoreOf(piece.results);
  const offer = redoOffer(piece);
  const next = partAfter(piece);
  const whole = withPrior(piece);
  const goals = piece.check?.goals ?? [];
  const met = goals.filter((g) => g.met).length;
  const clean = met === goals.length && !piece.check?.facts?.length;
  const line = [
    score.marks > 0 ? `${score.self} of ${score.marks} fixed by yourself` : clean ? 'Nothing to fix' : 'No mistakes marked',
    ...(goals.length > 0 ? [`${met} of ${goals.length} goals in the first try`] : []),
    `${ownWords(piece)}% your own words`,
  ].join(' · ');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(whole);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // No clipboard access: the text can still be selected.
    }
  };

  const old = before?.first && before.check ? before : null;
  const part = old && piece.part !== undefined ? paragraphs(old.first!)[piece.part] : null;
  const oldMarks = old ? old.check!.marks.filter((m) => !part || (m.at.start >= part.start && m.at.start < part.end)).length : 0;

  return (
    <div className="space-y-5">
      {old && piece.check ? (
        <div className="space-y-3">
          <p className="text-sm font-medium text-gray-100 tabular-nums">
            Mistakes in the first try: {oldMarks} → {piece.check.marks.length}
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <Version label="Before" text={part ? old.first!.slice(part.start, part.end) : old.first!} dim />
            <Version label="Now" text={piece.first ?? ''} />
          </div>
          {piece.text !== piece.first && <Version label="Your last version" text={piece.text} />}
        </div>
      ) : (
        <Version label={next ? 'Your text so far' : undefined} text={whole} />
      )}
      <p className="text-sm text-gray-400 tabular-nums">{line}</p>
      <div className="flex flex-wrap items-center gap-2">
        {next && (
          <Button size="lg" className="px-5 max-md:h-11" onClick={onNext}>
            Next part{outline ? `: ${outline[next.step]}` : ''}
          </Button>
        )}
        {offer && (
          <Button size="lg" variant={next ? 'quiet' : 'default'} className="px-5 max-md:h-11" onClick={() => onAgain(offer.part)}>
            Write it again
          </Button>
        )}
        <Button variant="quiet" size="lg" className="px-5 max-md:h-11" onClick={() => void copy()}>
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
      {offer && <p className="text-xs text-gray-500">{offer.part === undefined ? 'From an empty box, to see what stayed with you.' : `Only part ${offer.part + 1}, from an empty box.`}</p>}
      <WriteRemember parts={parts} />
    </div>
  );
}

function Version({ label, text, dim = false }: { label?: string; text: string; dim?: boolean }) {
  return (
    <div>
      {label && <p className="mb-1 text-xs text-gray-500">{label}</p>}
      <p className={`whitespace-pre-wrap break-words text-base leading-relaxed ${dim ? 'text-gray-400' : 'text-gray-100'}`}>{text}</p>
    </div>
  );
}
