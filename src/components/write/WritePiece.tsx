'use client';

import { useMemo } from 'react';

import { Back, HeadWord, PageHead } from '@/components/ui/heading';
import { useConfirm } from '@/components/ConfirmDialog';
import { WriteCards } from '@/components/write/WriteCards';
import { WriteDone } from '@/components/write/WriteDone';
import { WriteEditor, type Watch } from '@/components/write/WriteEditor';
import { WriteFinal } from '@/components/write/WriteFinal';
import { useNavFocus } from '@/hooks/useNavFocus';
import { useWriting } from '@/hooks/useWriting';
import { assemble, buildCards } from '@/lib/write/marks';
import { partAfter } from '@/lib/write/progress';
import { titleOf } from '@/lib/write/title';
import type { CardResult, Writing } from '@/lib/write/types';

type Props = { initial: Writing; watch: Watch | null; before?: Writing; /** All parts of this text, this one too. */ parts: Writing[]; onAgain: (w: Writing, part?: number) => void; onNext: (w: Writing) => void; onPieces: () => Promise<unknown>; /** Everything here was deleted: begin the same task again. */ onRestart: (w: Writing) => void; onBack: (deleted?: boolean) => void };

/** One piece, step by step: write, fix each sentence, last version, done. */
export function WritePiece({ initial, watch, before, parts, onAgain, onNext, onPieces, onRestart, onBack }: Props) {
  useNavFocus(true);
  const confirm = useConfirm();
  const { piece, checking, error, change, check, remove } = useWriting(initial, watch?.pattern ?? null);
  const cards = useMemo(() => (piece.first && piece.check ? buildCards(piece.first, piece.check) : []), [piece.first, piece.check]);
  const results = piece.results ?? [];

  const finishCard = (r: CardResult) => {
    const next = [...results, r];
    change({ results: next, ...(next.length === cards.length ? { text: assemble(piece.first!, cards, next) } : {}) });
  };
  const started = !!(piece.text || piece.check || piece.prior);
  /** A finished text is started again from the list. */
  const unfinished = piece.status !== 'done' || partAfter(piece) !== null;
  const many = parts.length > 1;
  const onDelete = async () => {
    if ((await confirm({ title: many ? 'Delete this text and all its parts?' : 'Delete this text?', confirmLabel: 'Delete', destructive: true })) && (await remove(parts))) onBack(true);
  };
  const onStartOver = async () => {
    if ((await confirm({ title: many ? 'Start over from part 1? All parts are deleted.' : 'Start over? This text is deleted.', confirmLabel: 'Start over', destructive: true })) && (await remove(parts))) onRestart(piece);
  };

  return (
    <div className="space-y-5">
      <PageHead
        title={piece.kind === 'own' && !piece.check ? 'My text' : titleOf(piece)}
        back={<Back to="Write" onClick={() => !checking && onBack()} />}
        action={
          started && (
            <span className="flex shrink-0">
              {unfinished && (
                <HeadWord disabled={checking} onClick={() => void onStartOver()}>
                  Start over
                </HeadWord>
              )}
              <HeadWord disabled={checking} onClick={() => void onDelete()}>
                Delete
              </HeadWord>
            </span>
          )
        }
      />

      {piece.status === 'draft' && <WriteEditor piece={piece} watch={watch} checking={checking} error={error} onChange={change} onCheck={() => void check()} />}
      {piece.status === 'checked' && results.length < cards.length && (
        <WriteCards key={results.length} card={cards[results.length]} at={results.length} total={cards.length} before={piece.first!.slice(0, cards[results.length].sentence.start)} after={piece.first!.slice(cards[results.length].sentence.end)} task={piece.promptText} channel={piece.channel} free={piece.help === 4} onDone={finishCard} />
      )}
      {piece.status === 'checked' && results.length >= cards.length && (
        <WriteFinal piece={piece} onChange={change} onFinish={() => change({ status: 'done', doneAt: Date.now() })} />
      )}
      {piece.status === 'done' && (
        <WriteDone
          piece={piece}
          before={before}
          parts={[piece, ...parts.filter((p) => p.id !== piece.id && (p.step ?? 0) <= (piece.step ?? 0))]}
          onNext={() => void onPieces().then(() => onNext(piece))}
          onAgain={(part) => void onPieces().then(() => onAgain(piece, part))}
        />
      )}
    </div>
  );
}
