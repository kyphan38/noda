'use client';

import { useState } from 'react';

import { MistakesView } from '@/components/MistakesView';
import { TalkMistakesList } from '@/components/talk/TalkMistakesList';
import { Tabs } from '@/components/ui/tabs';

type Source = 'all' | 'talk' | 'dictation';
const SOURCES: { id: Source; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'talk', label: 'Speaking and writing' },
  { id: 'dictation', label: 'Dictation' },
];

/** Your speaking and writing mistakes by type, and the dictation lines you missed most. */
export function AllMistakesView() {
  const [source, setSource] = useState<Source>('all');
  return (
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
  );
}
