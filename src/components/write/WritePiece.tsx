'use client';

import { useMemo } from 'react';

import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ConfirmDialog';
import { WriteCards } from '@/components/write/WriteCards';
import { WriteDone } from '@/components/write/WriteDone';
import { WriteEditor } from '@/components/write/WriteEditor';
import { WriteFinal } from '@/components/write/WriteFinal';
import { useNavFocus } from '@/hooks/useNavFocus';
import { useWriting } from '@/hooks/useWriting';
import { patternLabel } from '@/lib/talk/mistake-bank';
import { assemble, buildCards } from '@/lib/write/marks';
import { titleOf } from '@/lib/write/title';
import type { CardResult, Writing } from '@/lib/write/types';

type Props = { initial: Writing; watch: string | null; before?: Writing; onAgain: (w: Writing, part?: number) => void; onNext: (w: Writing) => void; onPieces: () => Promise<unknown>; onBack: (deleted?: string) => void };

/** One piece, step by step: write, fix each sentence, last version, done. */
export function WritePiece({ initial, watch, before, onAgain, onNext, onPieces, onBack }: Props) {
  useNavFocus(true);
  const confirm = useConfirm();
  const { piece, checking, error, change, check, remove } = useWriting(initial, watch);
  const cards = useMemo(() => (piece.first && piece.check ? buildCards(piece.first, piece.check) : []), [piece.first, piece.check]);
  const results = piece.results ?? [];

  const finishCard = (r: CardResult) => {
    const next = [...results, r];
    change({ results: next, ...(next.length === cards.length ? { text: assemble(piece.first!, cards, next) } : {}) });
  };
  const onDelete = async () => {
    if (await confirm({ title: 'Delete this piece?', confirmLabel: 'Delete', destructive: true })) if (await remove()) onBack(piece.id);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Button variant="word" size="sm" className="-ml-2.5 max-md:h-9" disabled={checking} onClick={() => onBack()}>
          ← All tasks
        </Button>
        {(piece.text || piece.check) && (
          <Button variant="word" size="sm" className="-mr-2.5 max-md:h-9" disabled={checking} onClick={() => void onDelete()}>
            Delete
          </Button>
        )}
      </div>

      {(piece.kind !== 'own' || piece.check) && <h2 className="text-base font-medium text-gray-100">{titleOf(piece)}</h2>}

      {piece.status === 'draft' && <WriteEditor piece={piece} watch={watch && patternLabel(watch)} checking={checking} error={error} onChange={change} onCheck={() => void check()} />}
      {piece.status === 'checked' && results.length < cards.length && (
        <WriteCards key={results.length} card={cards[results.length]} at={results.length} total={cards.length} free={piece.help === 4} onDone={finishCard} />
      )}
      {piece.status === 'checked' && results.length >= cards.length && (
        <WriteFinal piece={piece} onChange={change} onFinish={() => change({ status: 'done', doneAt: Date.now() })} />
      )}
      {piece.status === 'done' && (
        <WriteDone
          piece={piece}
          before={before}
          onNext={() => void onPieces().then(() => onNext(piece))}
          onAgain={(part) => void onPieces().then(() => onAgain(piece, part))}
        />
      )}
    </div>
  );
}
