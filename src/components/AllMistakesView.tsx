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
    <div className="mt-3 space-y-6">
      <Tabs choice label="Source" items={SOURCES} value={source} onChange={setSource} />
      {source !== 'dictation' && <TalkMistakesList showEmpty={source === 'talk'} />}
      {source !== 'talk' && <MistakesView />}
    </div>
  );
}
