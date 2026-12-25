'use client';

import { useEffect, useState } from 'react';

import { DailyView } from '@/components/DailyView';
import { MistakesView } from '@/components/MistakesView';
import { SpeakingView } from '@/components/SpeakingView';
import { TalkMistakesList } from '@/components/talk/TalkMistakesList';
import { TalkStarredList } from '@/components/talk/TalkStarredList';
import { Tabs } from '@/components/ui/tabs';
import { REVIEW_TABS, reviewTabFromSearch, type ReviewTab } from '@/lib/nav';

type Source = 'all' | 'talk' | 'dictation';
const SOURCES: { id: Source; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'talk', label: 'Talk' },
  { id: 'dictation', label: 'Dictation' },
];

/** Everything to look back on: today's review, mistakes, speaking scores and starred phrases. */
export function ReviewView() {
  const [tab, setTab] = useState<ReviewTab>('today');
  const [source, setSource] = useState<Source>('all');

  useEffect(() => {
    // Every visit starts on Today; a ?tab= link (old /speaking page) opens that tab.
    const next = reviewTabFromSearch(window.location.search);
    if (next) setTab(next);
  }, []);

  return (
    <div className="space-y-5">
      <Tabs items={REVIEW_TABS} value={tab} onChange={setTab} />

      {tab === 'today' && <DailyView />}
      {tab === 'mistakes' && (
        <div className="space-y-5">
          <Tabs choice small label="Source" items={SOURCES} value={source} onChange={setSource} />
          {source !== 'dictation' && <TalkMistakesList showEmpty={source === 'talk'} />}
          {source !== 'talk' && (
            <section className="space-y-2">
              {source === 'all' && <h2 className="text-sm font-medium text-gray-400">Dictation</h2>}
              <MistakesView />
            </section>
          )}
        </div>
      )}
      {tab === 'speaking' && <SpeakingView />}
      {tab === 'starred' && <TalkStarredList open />}
    </div>
  );
}
