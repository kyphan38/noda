'use client';

import { useEffect, useState, type ReactNode } from 'react';

import { TalkSayCheck } from '@/components/talk/TalkSayCheck';
import { Button } from '@/components/ui/button';
import { PageHead } from '@/components/ui/heading';
import { applyWarmupAnswer, patternLabel, pickWarmup, type TalkMistake, type WarmupItem } from '@/lib/talk/mistake-bank';
import { isPhraseSpoken, isPhraseTyped } from '@/lib/talk/phrase-check';
import { getTalkStore } from '@/lib/talk/store';

/**
 * Fix a few of your own past Talk mistakes: before a talk, or in Today's review.
 * Calls onDone at once when the bank is empty.
 */
export function TalkWarmup({ onDone, title = 'Warm-up', doneLabel = 'Start the talk', skipLabel = 'Skip warm-up', back }: { onDone: () => void; title?: string; doneLabel?: string; skipLabel?: string; back?: ReactNode }) {
  const [bank, setBank] = useState<Map<string, TalkMistake> | null>(null);
  const [items, setItems] = useState<WarmupItem[]>([]);
  const [i, setI] = useState(0);
  const [right, setRight] = useState<boolean | null>(null);

  useEffect(() => {
    let alive = true;
    getTalkStore()
      .listMistakes()
      .catch(() => [])
      .then((rows) => {
        if (!alive) return;
        const picked = pickWarmup(rows);
        if (picked.length === 0) return onDone();
        setBank(new Map(rows.map((m) => [m.pattern, m])));
        setItems(picked);
      });
    return () => {
      alive = false;
    };
    // Loaded once when the talk opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const item = items[i];
  if (!bank || !item) return null;

  const answer = (guesses: string[]) => {
    const ok = guesses.some((g) => isPhraseTyped(g, item.right) || isPhraseSpoken(g, item.right));
    setRight(ok);
    const m = bank.get(item.pattern);
    if (!m) return;
    const next = applyWarmupAnswer(m, ok, Date.now());
    setBank(new Map(bank).set(m.pattern, next));
    void getTalkStore().saveMistakes([next]).catch(() => {});
  };

  return (
    <div className="space-y-6">
      <PageHead title={title} back={back}>
        {i + 1} of {items.length} · {patternLabel(item.pattern)}
      </PageHead>
      <div>
        <p className="text-sm text-gray-400">You said or wrote</p>
        <p className="mt-1 break-words text-[22px] leading-snug tracking-tight text-gray-100">{item.wrong}</p>
      </div>
      {right === null ? (
        <TalkSayCheck key={i} big placeholder="The right words" onAnswer={answer} />
      ) : (
        <div className="space-y-4">
          <div>
            <p className="text-sm text-gray-400">{right ? 'Right' : 'Not quite'}</p>
            <p className="mt-1 break-words text-[22px] font-medium leading-snug tracking-tight text-gray-100">{item.right}</p>
            {item.why && <p className="mt-1 text-sm text-gray-400">{item.why}</p>}
          </div>
          <Button
            onClick={() => {
              setRight(null);
              if (i + 1 < items.length) setI(i + 1);
              else onDone();
            }}
            size="main"
          >
            {i + 1 < items.length ? 'Next' : doneLabel}
          </Button>
        </div>
      )}
      <button type="button" onClick={onDone} className="mx-auto block min-h-11 px-4 text-sm text-gray-400 hover:text-gray-100">
        {skipLabel}
      </button>
    </div>
  );
}
