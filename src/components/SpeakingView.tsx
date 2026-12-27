'use client';

import { useEffect, useState } from 'react';

import { ScoreChart } from '@/components/ScoreChart';
import { RowList } from '@/components/ui/row';
import { useKept } from '@/hooks/useKept';
import { listAllSpeakingAttemptsFirestore } from '@/lib/db';
import { dailyScores, topHabits, topWords, type Habit, type ScorePoint, type WordMiss } from '@/lib/speaking-stats';

type Stats = { days: ScorePoint[]; habits: Habit[]; words: WordMiss[]; total: number };

/** Speaking over time (N5) and the sound habits that keep going wrong (N6), from every speaking check. */
export function SpeakingView() {
  const [stats, setStats] = useKept<Stats | null>('progress.speaking', null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    listAllSpeakingAttemptsFirestore()
      .then((all) => {
        if (!alive) return;
        setStats({ days: dailyScores(all), habits: topHabits(all, 5), words: topWords(all, 5), total: all.length });
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [setStats]);

  if (failed && !stats) return <p className="text-sm text-gray-400">Could not load your progress. Try again later.</p>;
  if (!stats) return <p className="breathe text-sm text-gray-500">Loading…</p>;
  if (stats.total === 0) return <p className="text-sm text-gray-400">No speaking checks yet. Start one from the player in Shadowing.</p>;

  return (
    <div className="space-y-8">
      <section className="space-y-2">
        <h2 className="text-sm font-bold uppercase tracking-wider text-gray-500">Score by day</h2>
        <ScoreChart points={stats.days} label="latest day" />
        <p className="text-xs text-gray-500 tabular-nums">
          {stats.total} {stats.total === 1 ? 'check' : 'checks'} on {stats.days.length} {stats.days.length === 1 ? 'day' : 'days'}
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-bold uppercase tracking-wider text-gray-500">Sounds to practise</h2>
        {stats.habits.length === 0 ? (
          <p className="text-sm text-gray-400">Every sound habit came through so far.</p>
        ) : (
          <RowList>
            {stats.habits.map((h) => (
              <li key={h.label} className="flex items-baseline gap-3 px-2 py-2.5 text-sm">
                <span className="min-w-0 flex-1 text-gray-100">{h.label}</span>
                <span className="shrink-0 text-xs text-gray-500 tabular-nums">
                  missed {h.misses} of {h.checks}
                </span>
              </li>
            ))}
          </RowList>
        )}
      </section>

      {stats.words.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-gray-500">Words said wrong</h2>
          <p className="text-sm text-gray-300">
            {stats.words.map((w) => `${w.word} (${w.times})`).join(' · ')}
          </p>
        </section>
      )}
    </div>
  );
}
