'use client';

import { useEffect } from 'react';

import { Heading } from '@/components/ui/heading';
import { RowList, RowNote, RowText } from '@/components/ui/row';
import { useKept } from '@/hooks/useKept';
import { weekSummary, type WeekSummary } from '@/lib/talk/stats';
import { getTalkStore } from '@/lib/talk/store';

const WEEK_MS = 7 * 86_400_000;

/** This week's talking at a glance. Nothing before the first talk. */
export function TalkWeekCard() {
  const [week, setWeek] = useKept<WeekSummary | null>('progress.week', null);

  useEffect(() => {
    let alive = true;
    const now = Date.now();
    getTalkStore()
      .listSessions(now - WEEK_MS)
      .then((sessions) => alive && setWeek(weekSummary(sessions, now)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [setWeek]);

  if (!week || week.talks === 0) return null;
  return (
    <section className="space-y-2">
      <Heading>Talks this week</Heading>
      <RowList>
        <li className="flex min-h-[52px] items-center gap-3 px-2 py-2.5">
          <RowText
            name={`${week.talks} ${week.talks === 1 ? 'talk' : 'talks'}, ${week.minutes < 1 ? 'under 1 min' : `${week.minutes} min`}`}
            sub={week.topPatterns[0] && `Most often: ${week.topPatterns[0].label}`}
          />
          <RowNote>{week.wpm} words/min</RowNote>
        </li>
      </RowList>
    </section>
  );
}
