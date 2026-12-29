'use client';

import { useEffect } from 'react';

import { ScoreChart } from '@/components/ScoreChart';
import { Heading } from '@/components/ui/heading';
import { useKept } from '@/hooks/useKept';
import { listDays } from '@/lib/db';
import { dictationWeeks, MIN_DICTATION_WEEKS, MIN_TALK_WEEKS, talkMistakeWeeks, trendStart } from '@/lib/progress-stats';
import type { ScorePoint } from '@/lib/speaking-stats';
import { getTalkStore } from '@/lib/talk/store';

/** Talk and dictation week by week. A chart shows once it has enough weeks. */
export function ProgressTrends() {
  const [talk, setTalk] = useKept<ScorePoint[]>('progress.talkWeeks', []);
  const [dictation, setDictation] = useKept<ReturnType<typeof dictationWeeks>>('progress.dictationWeeks', { lines: [], gaps: [] });

  useEffect(() => {
    let alive = true;
    const since = trendStart(Date.now());
    getTalkStore()
      .listSessions(since)
      .then((sessions) => alive && setTalk(talkMistakeWeeks(sessions)))
      .catch(() => {});
    listDays(since)
      .then((days) => alive && setDictation(dictationWeeks(days)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [setTalk, setDictation]);

  return (
    <>
      {talk.length >= MIN_TALK_WEEKS && (
        <Trend title="Talk mistakes per 100 words" points={talk} max={Math.max(1, ...talk.map((p) => p.score))} note="by week, lower is better" />
      )}
      {dictation.lines.length >= MIN_DICTATION_WEEKS && (
        <Trend title="Dictation right first time" points={dictation.lines} unit="%" note="by week" />
      )}
      {dictation.gaps.length >= MIN_DICTATION_WEEKS && (
        <Trend title="Gaps right first time" points={dictation.gaps} unit="%" note="by week" />
      )}
    </>
  );
}

function Trend({ title, points, unit = '', max, note }: { title: string; points: ScorePoint[]; unit?: string; max?: number; note: string }) {
  return (
    <section className="space-y-2">
      <Heading note={`${points[points.length - 1].score}${unit}`}>{title}</Heading>
      <ScoreChart points={points} label={title} note={note} max={max} unit={unit} />
    </section>
  );
}
