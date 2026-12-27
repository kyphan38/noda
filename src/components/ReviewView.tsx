'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import { DailyView, loadDailyPlan, type DailyPlan, type DailyResult } from '@/components/DailyView';
import { Button } from '@/components/ui/button';
import { Focus, Heading, PageHead } from '@/components/ui/heading';
import { Row, RowList, RowText } from '@/components/ui/row';
import { useKept } from '@/hooks/useKept';
import { doneToday } from '@/lib/days';
import { listDays, markPracticed } from '@/lib/db';
import { reviewRedirect } from '@/lib/nav';
import { reviewCount, reviewWhat } from '@/lib/today';

const DAY_MS = 86_400_000;

/** Review: what waits for today, then the lists you can look back at. */
export function ReviewView() {
  const router = useRouter();
  const [plan, setPlan] = useKept<DailyPlan | null>('today.plan', null);
  /** The review that is running: a later load must not change it. */
  const [reviewing, setReviewing] = useState<DailyPlan | null>(null);
  const [done, setDone] = useKept('review.done', false);
  const [result, setResult] = useState<DailyResult | null>(null);
  const loading = useRef<Promise<DailyPlan> | null>(null);
  const startAtOnce = useRef(false);

  const start = useCallback(() => {
    setResult(null);
    // Fresh, not the kept one: a line or word done a minute ago must not come again.
    void loading.current?.then((p) => reviewCount(p) > 0 && setReviewing(p));
  }, []);

  const load = useCallback(() => {
    loading.current = loadDailyPlan().then((p) => {
      setPlan(p);
      return p;
    });
    const now = Date.now();
    void listDays(now - DAY_MS)
      .then((days) => setDone(doneToday(days, 'review', now)))
      .catch(() => {});
  }, [setPlan, setDone]);

  useEffect(() => {
    const old = reviewRedirect(window.location.search);
    if (old) return router.replace(old);
    // Today's button comes here with ?start=1; a reload must not start it again.
    if (new URLSearchParams(window.location.search).has('start')) {
      startAtOnce.current = true;
      window.history.replaceState(null, '', window.location.pathname);
    }
    load();
    if (startAtOnce.current) start();
  }, [load, router, start]);

  if (reviewing)
    return (
      <DailyView
        plan={reviewing}
        onLeave={() => {
          setReviewing(null);
          load();
        }}
        onDone={(r) => {
          markPracticed('review', 'daily');
          setResult(r);
          setReviewing(null);
          load();
        }}
      />
    );
  if (!plan)
    return (
      <>
        <PageHead title="Review" />
        <p className="breathe mt-6 text-sm text-gray-500">Loading…</p>
      </>
    );

  const count = reviewCount(plan);
  const lists = [
    { href: '/mistakes/', name: 'Mistakes', sub: plan.topMistake && `Most often: ${plan.topMistake}` },
    { href: '/words/', name: 'Words', sub: plan.nextWord && `Next: ${plan.nextWord}` },
    { href: '/progress/', name: 'Progress', sub: 'Speaking score and sounds' },
  ];

  return (
    <>
      <PageHead title="Review" />
      <div className="mt-6 space-y-8">
        {result && result.length > 0 && (
          <p role="status" className="text-sm text-gray-100 tabular-nums">
            Review done: {result.map((r) => `${r.right}/${r.total} ${r.what}`).join(', ')} right.
          </p>
        )}

        {count > 0 ? (
          <Focus number={count} after={`${reviewWhat(plan)} for today`}>
            <Button size="main" onClick={start}>
              Start review
            </Button>
          </Focus>
        ) : (
          <Focus title={done || result ? 'Done for today' : 'Nothing to review'} after="Lines, words and mistakes come back here." />
        )}

        <section className="space-y-2">
          <Heading>Look back</Heading>
          <RowList>
            {lists.map((l) => (
              <li key={l.href}>
                <Row onClick={() => router.push(l.href)}>
                  <RowText name={l.name} sub={l.sub} />
                  <span aria-hidden className="text-gray-500">
                    ›
                  </span>
                </Row>
              </li>
            ))}
          </RowList>
        </section>
      </div>
    </>
  );
}
