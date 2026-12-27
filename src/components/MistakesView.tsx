'use client';

import { useEffect, useRef, useState } from 'react';

import type { LessonMedia } from '@/components/LineClip';
import { MissPractice } from '@/components/MissPractice';
import { Row, RowList } from '@/components/ui/row';
import { useKept } from '@/hooks/useKept';

import { listLessonsFirestore, listMissesFirestore, saveMissReview } from '@/lib/db';
import { topMisses, type MissRow } from '@/lib/dictation-misses';
import { isWaiting, nextReview, type ReviewResult } from '@/lib/miss-schedule';

const LIST_SIZE = 30;
const NO_MEDIA = new Map<string, LessonMedia>();
const key = (r: MissRow) => `${r.lessonId}:${r.sentenceId}`;

/** Sentences written wrong most often, in every lesson. Tap one to hear it and write it again. */
export function MistakesView() {
  const [rows, setRows] = useKept<MissRow[] | null>('mistakes.rows', null);
  const [media, setMedia] = useKept<Map<string, LessonMedia>>('mistakes.media', NO_MEDIA);
  const [open, setOpen] = useState<string | null>(null);
  /** Some lines wait for a later review day. */
  const [waiting, setWaiting] = useKept('mistakes.waiting', false);
  const [failed, setFailed] = useState(false);
  /** Kept rows are for showing: a review is saved on top of fresh ones only. */
  const [fresh, setFresh] = useState(false);
  /** Lines written right before the fresh rows came: saved once they are here. */
  const early = useRef(new Map<string, ReviewResult>());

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
        let ready = all.filter((r) => !isWaiting(r, Date.now()));
        let later = ready.length < all.length;
        for (const r of ready) {
          const result = early.current.get(key(r));
          if (!result) continue;
          void saveMissReview(r, result).catch(() => {});
          if (nextReview(r, result, Date.now())) later = true;
        }
        ready = ready.filter((r) => !early.current.has(key(r)));
        early.current.clear();
        setWaiting(later);
        setRows(ready.slice(0, LIST_SIZE));
        setFresh(true);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [setMedia, setRows, setWaiting]);

  if (failed) return <p className="text-sm text-gray-400">Could not load your mistakes. Try again later.</p>;
  if (rows === null) return <p className="breathe text-sm text-gray-500">Loading…</p>;
  if (rows.length === 0) {
    return <p className="text-sm text-gray-400">{waiting ? 'All done for now. Lines come back on their review day.' : 'No mistakes yet. They show up after Dictation.'}</p>;
  }

  return (
    <RowList>
      {rows.map((r) => (
        <li key={key(r)}>
          {open === key(r) ? (
            <MissPractice
              row={r}
              lesson={media.get(r.lessonId)}
              onClose={() => setOpen(null)}
              onRight={(result) => {
                if (fresh) void saveMissReview(r, result).catch(() => {});
                else early.current.set(key(r), result);
                if (nextReview(r, result, Date.now())) setWaiting(true);
                setRows((prev) => (prev ?? []).filter((x) => key(x) !== key(r)));
                setOpen(null);
              }}
            />
          ) : (
            <Row onClick={() => setOpen(key(r))} className="items-baseline">
              <span className="min-w-0 flex-1 truncate text-sm text-gray-100">{media.get(r.lessonId)?.name ?? r.lessonName}</span>
              <span className="shrink-0 text-xs text-gray-500 tabular-nums">
                {r.n} {r.n === 1 ? 'miss' : 'misses'}
              </span>
            </Row>
          )}
        </li>
      ))}
    </RowList>
  );
}
