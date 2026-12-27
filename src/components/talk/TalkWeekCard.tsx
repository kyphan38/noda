'use client';

import { useEffect } from 'react';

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
  const parts = [
    `${week.talks}`,
    week.minutes < 1 ? 'under 1 min' : `${week.minutes} min`,
    `${week.wpm} words/min`,
  ];
  return (
    <p className="text-xs text-gray-500" title={week.topPatterns.map((p) => `${p.label}: ${p.n}`).join(', ')}>
      <span className="text-gray-300">Talks this week</span> · {parts.join(' · ')}
      {week.topPatterns[0] && <> · most: {week.topPatterns[0].label}</>}
    </p>
  );
}
