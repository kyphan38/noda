'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { loadDailyPlan, type DailyPlan } from '@/components/DailyView';
import { Button } from '@/components/ui/button';
import { Focus, Heading } from '@/components/ui/heading';
import { Row, RowList, RowText } from '@/components/ui/row';
import { dayStreak, doneToday, nextSkill, WEEK_DOTS, weekDots, withOldTalks, type Days, type Skill } from '@/lib/days';
import { listDays, listLessonsFirestore, listWritings } from '@/lib/db';
import { useKept } from '@/hooks/useKept';
import { keepValue } from '@/lib/kept';
import { getTalkStore } from '@/lib/talk/store';
import { mergeLocal } from '@/lib/write/local';
import { reviewText, suggestLesson, suggestTalk, suggestWriting, type Suggestion } from '@/lib/today';

/** Long enough back for any real streak, short enough to stay a small read. */
const LOOK_BACK_MS = 120 * 86_400_000;

type Data = { days: Days; now: number; lesson: Suggestion; talk: Suggestion; write: Suggestion };

const ROWS: { skill: Skill; label: string; doing: string }[] = [
  { skill: 'listen', label: 'Listen', doing: 'listening' },
  { skill: 'talk', label: 'Speak', doing: 'speaking' },
  { skill: 'write', label: 'Write', doing: 'writing' },
  { skill: 'review', label: 'Review', doing: 'review' },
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

/** The first page: the skill practiced least, with one button. The other three are rows. */
export function TodayView() {
  const router = useRouter();
  const [data, setData] = useKept<Data | null>('today.data', null);
  const [plan, setPlan] = useKept<DailyPlan | null>('today.plan', null);

  useEffect(() => {
    void Promise.all([loadData(), loadDailyPlan()]).then(([d, p]) => {
      setData(d);
      setPlan(p);
    });
  }, [setData, setPlan]);

  if (!data || !plan) return <p className="breathe text-sm text-gray-500">Loading…</p>;

  const waiting = reviewText(plan.lines.length, plan.words.length, plan.fixes);
  const todo: Record<Skill, Suggestion> = {
    listen: data.lesson,
    talk: data.talk,
    write: data.write,
    review: { text: waiting ?? (doneToday(data.days, 'review', data.now) ? 'Done for today' : 'Nothing to review'), href: '/review/' },
  };
  // On a tie, what is waiting for review comes first.
  const next = nextSkill(data.days, waiting ? ['review', 'write', 'talk', 'listen'] : ['write', 'talk', 'listen'], data.now) as Skill;
  const main = ROWS.find((r) => r.skill === next)!;
  const streak = dayStreak(data.days, data.now);
  const weekday = new Date(data.now).toLocaleDateString('en-US', { weekday: 'long' });

  return (
    <>
      <p className="text-sm text-gray-400 tabular-nums">
        {weekday}
        {streak > 0 && ` · ${streak}-day streak`}
      </p>

      <div className="mt-6 space-y-8">
        <Focus before={`Next: ${main.label}`} title={todo[next].text}>
          <Button size="main" onClick={() => router.push(next === 'review' ? '/review/?start=1' : todo[next].href)}>
            {todo[next].going ? 'Continue' : 'Start'} {main.doing}
          </Button>
        </Focus>

        <section className="space-y-2">
          <Heading note="days this week">Also today</Heading>
          <RowList>
            {ROWS.filter((r) => r.skill !== next).map(({ skill, label }) => {
              const dots = weekDots(data.days, skill, data.now);
              return (
                <li key={skill}>
                  <Row onClick={() => router.push(todo[skill].href)}>
                    <RowText name={label} sub={todo[skill].text} />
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
        </section>
      </div>
    </>
  );
}
