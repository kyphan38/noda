'use client';

import { useEffect, useState } from 'react';

import { GRADUATE_STREAK, patternLabel, type TalkMistake } from '@/lib/talk/mistake-bank';
import { getTalkStore } from '@/lib/talk/store';
import { useKept } from '@/hooks/useKept';
import { Heading } from '@/components/ui/heading';
import { Row, RowList, RowNote, RowText } from '@/components/ui/row';

/** Mistakes from talks and writing, grouped by pattern; open ones first. Shows nothing until there are some. */
export function TalkMistakesList({ showEmpty = false }: { showEmpty?: boolean }) {
  const [rows, setRows] = useKept<TalkMistake[] | null>('mistakes.talk', null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getTalkStore()
      .listMistakes()
      .then((r) => alive && setRows(r.sort((a, b) => Number(a.graduated) - Number(b.graduated) || b.hits - a.hits)))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [setRows]);

  if (failed && !rows) return showEmpty ? <p className="text-sm text-gray-400">Could not load your mistakes. Try again later.</p> : null;
  if (!rows) return null;
  if (rows.length === 0) return showEmpty ? <p className="text-sm text-gray-500">No mistakes yet.</p> : null;
  return (
    <section className="space-y-2">
      <Heading>Speaking and writing</Heading>
      <RowList>
        {rows.map((m) => (
          <li key={m.pattern} className={m.graduated ? 'opacity-50' : ''}>
            <Row aria-expanded={open === m.pattern} onClick={() => setOpen(open === m.pattern ? null : m.pattern)}>
              <RowText name={patternLabel(m.pattern)} sub={open === m.pattern ? undefined : m.examples[0]?.wrong} />
              <RowNote>{m.graduated ? 'done' : `${m.hits} ${m.hits === 1 ? 'time' : 'times'}`}</RowNote>
            </Row>
            {open === m.pattern && (
              <div className="space-y-3 px-2 pb-3">
              <ul className="space-y-2">
                {m.examples.slice(0, 5).map((e, i) => (
                  <li key={i} className="text-[15px]">
                    <span className="text-gray-500 line-through">{e.wrong}</span>
                    <span className="mx-1.5 text-gray-500">→</span>
                    <span className="font-medium text-gray-100">{e.right}</span>
                    {e.why && <span className="block text-[13px] text-gray-400">{e.why}</span>}
                  </li>
                ))}
              </ul>
              {!m.graduated && (
                <p className="text-[13px] text-gray-500 tabular-nums">
                  {m.cleanStreak} of {GRADUATE_STREAK} right answers in a row
                </p>
              )}
              </div>
            )}
          </li>
        ))}
      </RowList>
    </section>
  );
}
