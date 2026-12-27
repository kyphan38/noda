'use client';

import { useEffect, useState } from 'react';

import { ScoreChart } from '@/components/ScoreChart';
import { Focus, Heading } from '@/components/ui/heading';
import { RowList, RowNote, RowText } from '@/components/ui/row';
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
      <div className="space-y-4">
        <Focus number={stats.days.at(-1)?.score} after="speaking score, latest day" />
        <ScoreChart points={stats.days} label="Score by day" note={`${stats.total} ${stats.total === 1 ? 'check' : 'checks'}`} />
      </div>

      <section className="space-y-2">
        <Heading>Sounds to practise</Heading>
        {stats.habits.length === 0 ? (
          <p className="text-sm text-gray-400">Every sound habit came through so far.</p>
        ) : (
          <RowList>
            {stats.habits.map((h) => (
              <li key={h.label} className="flex min-h-[52px] items-center gap-3 px-2 py-2.5">
                <RowText name={h.label} />
                <RowNote>
                  missed {h.misses} of {h.checks}
                </RowNote>
              </li>
            ))}
          </RowList>
        )}
      </section>

      {stats.words.length > 0 && (
        <section className="space-y-2">
          <Heading>Words said wrong</Heading>
          <p className="text-sm text-gray-300">
            {stats.words.map((w) => `${w.word} (${w.times})`).join(' · ')}
          </p>
        </section>
      )}
    </div>
  );
}
