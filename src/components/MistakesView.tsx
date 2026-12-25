'use client';

import { useEffect, useState } from 'react';

import { MissPractice, type LessonMedia } from '@/components/MissPractice';

import { listLessonsFirestore, listMissesFirestore, saveMissReview } from '@/lib/db';
import { topMisses, type MissRow } from '@/lib/dictation-misses';
import { isWaiting, nextReview } from '@/lib/miss-schedule';

const LIST_SIZE = 30;

/** Sentences written wrong most often, in every lesson. Tap one to hear it and write it again. */
export function MistakesView() {
  const [rows, setRows] = useState<MissRow[] | null>(null);
  const [media, setMedia] = useState<Map<string, LessonMedia>>(new Map());
  const [open, setOpen] = useState<string | null>(null);
  /** Some lines wait for a later review day. */
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all([listMissesFirestore(), listLessonsFirestore()])
      .then(([docs, lessons]) => {
        if (!alive) return;
        const live = lessons.filter((l) => !l.isTrashed);
        setMedia(
          new Map(live.map((l) => [l.id, { name: l.name, url: l.mediaUrl ?? null, youtube: l.source === 'youtube', videoId: l.youtubeVideoId ?? null }])),
        );
        // Lines waiting for a later review day come back by themselves.
        const all = topMisses(docs, new Set(live.map((l) => l.id)), Number.MAX_SAFE_INTEGER);
        const ready = all.filter((r) => !isWaiting(r, Date.now()));
        setWaiting(ready.length < all.length);
        setRows(ready.slice(0, LIST_SIZE));
      })
      .catch(() => alive && setRows([]));
    return () => {
      alive = false;
    };
  }, []);

  if (rows === null) return <p className="breathe text-sm text-gray-500">Loading…</p>;
  if (rows.length === 0) {
    return <p className="text-sm text-gray-400">{waiting ? 'All done for now. Lines come back on their review day.' : 'No mistakes yet. They show up after Dictation.'}</p>;
  }

  const key = (r: MissRow) => `${r.lessonId}:${r.sentenceId}`;
  return (
    <ul className="divide-y divide-gray-800 rounded-xl border border-gray-800 bg-gray-900/60">
      {rows.map((r) => (
        <li key={key(r)}>
          {open === key(r) ? (
            <MissPractice
              row={r}
              lesson={media.get(r.lessonId)}
              onClose={() => setOpen(null)}
              onRight={(result) => {
                void saveMissReview(r, result).catch(() => {});
                if (nextReview(r, result, Date.now())) setWaiting(true);
                setRows((prev) => (prev ?? []).filter((x) => key(x) !== key(r)));
                setOpen(null);
              }}
            />
          ) : (
            <button type="button" onClick={() => setOpen(key(r))} className="flex w-full items-baseline gap-3 px-4 py-3 text-left hover:bg-gray-800/60">
              <span className="min-w-0 flex-1 truncate text-sm text-gray-100">{media.get(r.lessonId)?.name ?? r.lessonName}</span>
              <span className="shrink-0 text-xs text-gray-500 tabular-nums">
                {r.n} {r.n === 1 ? 'miss' : 'misses'}
              </span>
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
