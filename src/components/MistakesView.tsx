'use client';

import { useEffect, useRef, useState } from 'react';

import type { LessonMedia } from '@/components/LineClip';
import { MissPractice } from '@/components/MissPractice';
import { Heading } from '@/components/ui/heading';
import { Row, RowList, RowNote, RowText } from '@/components/ui/row';
import { useKept } from '@/hooks/useKept';

import { listLessonsFirestore, listMissesFirestore, saveMissReview, saveOldMissReview } from '@/lib/db';
import { topMisses, type MissRow } from '@/lib/dictation-misses';
import { isWaiting, nextReview } from '@/lib/miss-schedule';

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
  const [fresh, setFresh] = useState(false);
  /** Lines written right before the fresh rows came: those rows may still hold them. */
  const early = useRef(new Set<string>());

  useEffect(() => {
    let alive = true;
    Promise.all([listMissesFirestore(), listLessonsFirestore()])
      .then(([docs, lessons]) => {
        if (!alive) return;
        // Offline with nothing saved on this device: an empty answer, not an empty list.
        if (docs.length === 0 && !navigator.onLine) return setFailed(true);
        const live = lessons.filter((l) => !l.isTrashed);
        setMedia(
          new Map(live.map((l) => [l.id, { name: l.name, url: l.mediaUrl ?? null, youtube: l.source === 'youtube', videoId: l.youtubeVideoId ?? null }])),
        );
        // Lines waiting for a later review day come back by themselves.
        const all = topMisses(docs, new Set(live.map((l) => l.id)), Number.MAX_SAFE_INTEGER);
        const ready = all.filter((r) => !isWaiting(r, Date.now()) && !early.current.has(key(r)));
        setWaiting(ready.length < all.length);
        setRows(ready.slice(0, LIST_SIZE));
        setFresh(true);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [setMedia, setRows, setWaiting]);

  if (failed && rows === null) return <p className="text-sm text-gray-400">Could not load your mistakes. Try again later.</p>;
  if (rows === null) return <p className="breathe text-sm text-gray-500">Loading…</p>;
  if (rows.length === 0) {
    return (
      <section className="space-y-2">
        <Heading>Dictation</Heading>
        <p className="text-sm text-gray-400">{waiting ? 'All done for now. Lines come back on their review day.' : 'No mistakes yet. They show up after Dictation.'}</p>
      </section>
    );
  }

  // One list for each lesson; the lesson with the most missed line comes first.
  const lessons = new Map<string, MissRow[]>();
  for (const r of rows) lessons.set(r.lessonId, [...(lessons.get(r.lessonId) ?? []), r]);

  return (
    <div className="space-y-6">
      {[...lessons].map(([id, lines]) => (
        <section key={id} className="space-y-2">
          <Heading>Dictation: {media.get(id)?.name ?? lines[0].lessonName}</Heading>
          <RowList>
            {lines.map((r) => (
              <li key={key(r)}>
                <Row aria-expanded={open === key(r)} onClick={() => setOpen(open === key(r) ? null : key(r))}>
                  <RowText name={`Line ${r.sentenceId}`} />
                  <RowNote>
                    {r.n} {r.n === 1 ? 'miss' : 'misses'}
                  </RowNote>
                </Row>
                {open === key(r) && (
                  <div className="px-2 pt-1 pb-3">
                    <MissPractice
                      row={r}
                      lesson={media.get(r.lessonId)}
                      onRight={(result) => {
                        if (!fresh) early.current.add(key(r));
                        void (fresh ? saveMissReview : saveOldMissReview)(r, result).catch(() => {});
                        if (nextReview(r, result, Date.now())) setWaiting(true);
                        setRows((prev) => (prev ?? []).filter((x) => key(x) !== key(r)));
                        setOpen(null);
                      }}
                    />
                  </div>
                )}
              </li>
            ))}
          </RowList>
        </section>
      ))}
    </div>
  );
}
