'use client';

import { useEffect } from 'react';

import { Heading } from '@/components/ui/heading';
import { RowList, RowText } from '@/components/ui/row';
import { useKept } from '@/hooks/useKept';
import { stageLabel } from '@/lib/talk/phrase-stage';
import { speak } from '@/lib/talk/speak';
import { getTalkStore } from '@/lib/talk/store';
import type { TalkPhraseProgress } from '@/lib/talk/types';

const NONE: TalkPhraseProgress[] = [];

/** Phrases you kept in Speak, and how far each one is there. Nothing until you keep one. */
export function TalkStarredList() {
  const [rows, setRows] = useKept<TalkPhraseProgress[]>('words.starred', NONE);

  useEffect(() => {
    let alive = true;
    getTalkStore()
      .listStarred()
      .then((r) => alive && setRows(r.sort((a, b) => a.text.localeCompare(b.text))))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [setRows]);

  if (rows.length === 0) return null;
  const yours = rows.filter((r) => r.stage === 'active').length;
  return (
    <section className="space-y-2">
      <Heading note={`${yours} of ${rows.length} yours`}>Kept in Speak</Heading>
      <RowList>
        {rows.map((r) => (
          <li key={`${r.topicId}:${r.phraseId}`} className="flex min-h-[52px] items-center gap-3 px-2">
            <RowText name={r.text} sub={stageLabel(r.stage)} />
            <button type="button" aria-label={`Play ${r.text}`} onClick={() => speak(r.text)} className="min-h-11 pl-3 text-sm text-gray-400 hover:text-gray-100">
              Play
            </button>
          </li>
        ))}
      </RowList>
    </section>
  );
}
