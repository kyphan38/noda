'use client';

import { useSyncExternalStore } from 'react';

import { bgMusicPrefsStore } from '@/lib/bgMusic/prefs';
import { wordCardsOnStore } from '@/lib/lesson-session';

/** Word cards (N3) and background music, the same in every lesson tab. */
export function useLessonOptions() {
  const words = useSyncExternalStore(wordCardsOnStore.subscribe, wordCardsOnStore.get, () => false);
  const music = useSyncExternalStore(bgMusicPrefsStore.subscribe, bgMusicPrefsStore.get, bgMusicPrefsStore.getServer).enabled;
  return { words, music, changed: words || music };
}

/** Rows for the player's Options menu. */
export function LessonOptionRows() {
  const { words, music } = useLessonOptions();
  return (
    <div className="border-t border-gray-800 pt-1">
      <Switch label="Word meanings" title="Double click a word for its meaning" on={words} onChange={(v) => wordCardsOnStore.set(v)} />
      <Switch label="Music" title="Background music behind the lesson" on={music} onChange={(v) => bgMusicPrefsStore.set({ enabled: v })} />
    </div>
  );
}

function Switch(props: { label: string; title: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={props.on}
      title={props.title}
      onClick={() => props.onChange(!props.on)}
      className="flex w-full items-center rounded-lg px-2 py-2 text-left text-sm text-gray-300 transition-colors hover:bg-gray-800 hover:text-white"
    >
      <span className="flex-1">{props.label}</span>
      <span className={`text-xs ${props.on ? 'font-medium text-gray-100' : 'text-gray-500'}`}>{props.on ? 'on' : 'off'}</span>
    </button>
  );
}
