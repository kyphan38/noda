'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { DailyView, loadDailyPlan, type DailyPlan, type DailyResult } from '@/components/DailyView';
import { Button } from '@/components/ui/button';
import { Row, RowList } from '@/components/ui/row';
import { dayStreak, doneToday, nextSkill, WEEK_DOTS, weekDots, withOldTalks, type Days, type Skill } from '@/lib/days';
import { listDays, listLessonsFirestore, listWritings, markPracticed } from '@/lib/db';
import { useKept } from '@/hooks/useKept';
import { keepValue } from '@/lib/kept';
import { getTalkStore } from '@/lib/talk/store';
import { mergeLocal } from '@/lib/write/local';
import { reviewText, suggestLesson, suggestTalk, suggestWriting, type Suggestion } from '@/lib/today';

/** Long enough back for any real streak, short enough to stay a small read. */
const LOOK_BACK_MS = 120 * 86_400_000;

type Data = { days: Days; now: number; lesson: Suggestion; talk: Suggestion; write: Suggestion };

const ROWS: { skill: Skill; label: string; start: string }[] = [
  { skill: 'listen', label: 'Listen', start: 'Start listening' },
  { skill: 'talk', label: 'Speak', start: 'Start speaking' },
  { skill: 'write', label: 'Write', start: 'Start writing' },
  { skill: 'review', label: 'Review', start: 'Start review' },
];
const LINKS = [
  { href: '/mistakes/', label: 'Mistakes' },
  { href: '/words/', label: 'Words' },
  { href: '/progress/', label: 'Progress' },
];

async function loadData(): Promise<Data> {
  const now = Date.now();
  const store = getTalkStore();
  // One part that fails must not hide the others.
  const [days, lessons, topics, sessions, writings] = await Promise.all([
    listDays(now - LOOK_BACK_MS).catch((): Days => new Map()),
    listLessonsFirestore().catch(() => []),
    store.listTopics().catch(() => null),
    store.listSessions(now - LOOK_BACK_MS).catch(() => []),
    listWritings().catch(() => null),
  ]);
  const pieces = mergeLocal(writings ?? []);
  // Speak and Write open with these, so their first visit has no "Loading" either.
  if (topics) keepValue('talk.topics', topics);
  if (writings) keepValue('write.pieces', pieces);
  return { days: withOldTalks(days, sessions), now, lesson: suggestLesson(lessons), talk: suggestTalk(topics ?? [], sessions, now), write: suggestWriting(pieces, now) };
}

/** The first page: one row for each skill, all equal, and one button for the skill practiced least. */
export function TodayView() {
  const router = useRouter();
  const [data, setData] = useKept<Data | null>('today.data', null);
  const [plan, setPlan] = useKept<DailyPlan | null>('today.plan', null);
  /** The review that is running: a later load must not change it. */
  const [reviewing, setReviewing] = useState<DailyPlan | null>(null);
  const loading = useRef<Promise<DailyPlan> | null>(null);
  const [result, setResult] = useState<DailyResult | null>(null);

  const load = useCallback(() => {
    loading.current = Promise.all([loadData(), loadDailyPlan()]).then(([d, p]) => {
      setData(d);
      setPlan(p);
      return p;
    });
  }, [setData, setPlan]);

  useEffect(() => load(), [load]);

  if (!data || !plan) return <p className="breathe text-sm text-gray-500">Loading…</p>;

  if (reviewing)
    return (
      <DailyView
        plan={reviewing}
        onDone={(r) => {
          markPracticed('review', 'daily');
          setResult(r);
          setReviewing(null);
          load();
        }}
      />
    );

  const waiting = reviewText(plan.lines.length, plan.words.length, plan.fixes);
  const texts: Record<Skill, string> = {
    listen: data.lesson.text,
    talk: data.talk.text,
    write: data.write.text,
    review: waiting ?? (doneToday(data.days, 'review', data.now) ? 'Done for today' : 'Nothing to review'),
  };
  const open = (skill: Skill) => {
    if (skill === 'review') {
      setResult(null);
      // Fresh, not the kept one: a line or word done a minute ago must not come again.
      void loading.current?.then((p) => p.lines.length + p.words.length + p.fixes > 0 && setReviewing(p));
    } else router.push({ listen: data.lesson, talk: data.talk, write: data.write }[skill].href);
  };
  // On a tie, what is waiting for review comes first.
  const next = nextSkill(data.days, waiting ? ['review', 'write', 'talk', 'listen'] : ['write', 'talk', 'listen'], data.now) as Skill;
  const streak = dayStreak(data.days, data.now);
  const weekday = new Date(data.now).toLocaleDateString('en-US', { weekday: 'long' });

  return (
    <div className="space-y-6">
      <p className="-mt-6 text-sm text-gray-400 tabular-nums">
        {weekday}
        {streak > 0 && ` · ${streak}-day streak`}
      </p>

      {result && result.length > 0 && (
        <p role="status" className="text-sm text-gray-100 tabular-nums">
          Review done: {result.map((r) => `${r.right}/${r.total} ${r.what}`).join(', ')} right.
        </p>
      )}

      <RowList>
        {ROWS.map(({ skill, label }) => {
          const dots = weekDots(data.days, skill, data.now);
          return (
            <li key={skill}>
              <Row onClick={() => open(skill)} disabled={skill === 'review' && !waiting} className="py-3.5 disabled:cursor-default">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-gray-100">{label}</span>
                  <span className="block truncate text-xs text-gray-500">{texts[skill]}</span>
                </span>
                <span role="img" aria-label={`${dots} of ${WEEK_DOTS} days this week`} className="flex shrink-0 gap-1">
                  {Array.from({ length: WEEK_DOTS }, (_, i) => (
                    <span key={i} className={`h-1.5 w-1.5 rounded-full ${i < dots ? 'bg-gray-100' : 'bg-gray-700'}`} />
                  ))}
                </span>
              </Row>
            </li>
          );
        })}
      </RowList>

      <Button size="lg" className="w-full" onClick={() => open(next)}>
        {ROWS.find((r) => r.skill === next)?.start}
      </Button>

      <nav aria-label="Look back" className="flex gap-5 text-sm">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className="max-md:py-2 text-gray-400 hover:text-gray-100">
            {l.label} ›
          </Link>
        ))}
      </nav>
    </div>
  );
}
