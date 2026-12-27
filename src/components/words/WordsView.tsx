'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';

import { useConfirm } from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { RowList, RowNote, RowText } from '@/components/ui/row';
import { KeepWord } from '@/components/words/KeepWord';
import { Note } from '@/components/words/WordParts';
import { useKept } from '@/hooks/useKept';
import { dropWord, listLookedUp, listVocab, makeMissingSets } from '@/lib/db';
import { getTalkStore } from '@/lib/talk/store';
import type { NewWord } from '@/lib/vocab/collect';
import { wordId } from '@/lib/vocab/forms';
import { isLearning, MAX_LEARNING } from '@/lib/vocab/schedule';
import { nameOf, STEP_LABELS, type VocabWord } from '@/lib/vocab/types';

/** Words to choose from, shown before "Show more". */
const CHOICES = 8;
const NO_CHOICES: NewWord[] = [];

/** Looked up in lessons, or starred in Speak before words could be kept. */
async function loadChoices(kept: readonly VocabWord[]): Promise<NewWord[]> {
  const [seen, starred] = await Promise.all([listLookedUp().catch(() => []), getTalkStore().listStarred().catch(() => [])]);
  const ids = new Set(kept.map((w) => w.id));
  const all: NewWord[] = [
    ...seen.map((w) => ({ word: w.word, sentence: w.sentence, meaning: w.meaning, source: 'lesson' as const })),
    ...starred.map((p) => ({ word: p.text, sentence: '', source: 'speak' as const })),
  ];
  return all.filter((w) => {
    const id = wordId(w.word);
    if (!id || ids.has(id)) return false;
    ids.add(id);
    return true;
  });
}

/** The words you keep, how far each one is, and your own sentences with it. */
export function WordsView() {
  const [words, setWords] = useKept<VocabWord[] | null>('words.list', null);
  const [choices, setChoices] = useKept<NewWord[]>('words.choices', NO_CHOICES);
  const [all, setAll] = useState(false);
  const [failed, setFailed] = useState(false);
  const confirm = useConfirm();

  const load = useCallback(async () => {
    try {
      const rows = (await listVocab()).sort((a, b) => a.step - b.step || a.due - b.due);
      setWords(rows);
      makeMissingSets(rows);
      setChoices(await loadChoices(rows));
    } catch {
      setFailed(true);
    }
  }, [setChoices, setWords]);
  useEffect(() => {
    void load();
  }, [load]);

  if (failed) return <p className="text-sm text-gray-400">Could not load your words. Try again later.</p>;
  if (!words) return <p className="breathe text-sm text-gray-500">Loading…</p>;

  const learning = words.filter(isLearning);
  const yours = words.filter((w) => !isLearning(w));
  const drop = async (w: VocabWord) => {
    if (!(await confirm({ title: `Drop “${nameOf(w)}”?`, confirmLabel: 'Drop', destructive: true }))) return;
    await dropWord(w.id).catch(() => {});
    void load();
  };

  return (
    <div className="space-y-8">
      {learning.length > 0 ? (
        <WordList title="Learning" note={`${learning.length} of ${MAX_LEARNING}`} words={learning} onDrop={(w) => void drop(w)} />
      ) : (
        <p className="text-sm text-gray-400">Double click a word in a lesson, then Keep. It comes back in Review, each time with another question.</p>
      )}
      {yours.length > 0 && <WordList title="Yours" note={yours.length} words={yours} onDrop={(w) => void drop(w)} />}
      {choices.length > 0 && (
        <section className="space-y-2">
          <Heading>Worth keeping?</Heading>
          <RowList>
            {(all ? choices : choices.slice(0, CHOICES)).map((w) => (
              <li key={wordId(w.word)} className="flex min-h-[52px] items-center gap-3 px-2 py-2.5">
                <RowText name={w.word} sub={w.meaning || w.sentence} />
                <KeepWord word={w} className="shrink-0" />
              </li>
            ))}
          </RowList>
          {!all && choices.length > CHOICES && (
            <Button variant="word" size="sm" className="-ml-2.5 max-md:h-11" onClick={() => setAll(true)}>
              Show all {choices.length}
            </Button>
          )}
        </section>
      )}
    </div>
  );
}

function WordList({ title, note, words, onDrop }: { title: string; note: ReactNode; words: VocabWord[]; onDrop: (w: VocabWord) => void }) {
  return (
    <section className="space-y-2">
      <Heading note={note}>{title}</Heading>
      <RowList>
        {words.map((w) => (
          <li key={w.id}>
            <details>
              <summary className="flex min-h-[52px] cursor-pointer list-none items-center gap-3 px-2 py-2.5 hover:bg-gray-800/60 [&::-webkit-details-marker]:hidden">
                <RowText name={nameOf(w)} sub={w.mine[0] ? `You: ${w.mine[0].text}` : w.sentence} />
                {isLearning(w) && <RowNote>{w.set ? STEP_LABELS[w.step] : 'Getting ready'}</RowNote>}
              </summary>
              <div className="space-y-3 px-2 pb-4">
                {w.set && <Note label="It means">{w.set.meaning}</Note>}
                {w.set && w.set.partners.length > 0 && <Note label="Goes with">{w.set.partners.join(' · ')}</Note>}
                {w.set && <Note label="The difference">{w.set.near.line}</Note>}
                {w.sentence && <Note label="Where you met it">{w.sentence}</Note>}
                {w.mine.length > 0 && (
                  <Note label="Your sentences">
                    {w.mine.map((m) => (
                      <p key={m.at}>{m.text}</p>
                    ))}
                  </Note>
                )}
                <Button variant="word" size="sm" className="-ml-2.5 max-md:h-11" onClick={() => onDrop(w)}>
                  Drop
                </Button>
              </div>
            </details>
          </li>
        ))}
      </RowList>
    </section>
  );
}
