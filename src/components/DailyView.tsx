'use client';

import { useRef, useState } from 'react';

import { canPlayLines, MissPractice, type LessonMedia } from '@/components/MissPractice';
import { TalkWarmup } from '@/components/talk/TalkWarmup';
import { pickDailyLines } from '@/lib/daily-queue';
import { listLessonsFirestore, listMissesFirestore, saveMissReview } from '@/lib/db';
import { topMisses, type MissRow } from '@/lib/dictation-misses';
import { pickWarmup } from '@/lib/talk/mistake-bank';
import { getTalkStore } from '@/lib/talk/store';

export type DailyPlan = { lines: MissRow[]; media: Map<string, LessonMedia>; fixes: number };
export type DailyResult = { right: number; total: number };

/** What waits for review now: missed dictation lines, then Talk mistakes. */
export async function loadDailyPlan(): Promise<DailyPlan> {
  const [lines, fixes] = await Promise.all([
    Promise.all([listMissesFirestore(), listLessonsFirestore()])
      .then(([docs, lessons]) => {
        const live = lessons.filter((l) => !l.isTrashed);
        const media = new Map<string, LessonMedia>(
          live.map((l) => [l.id, { name: l.name, url: l.mediaUrl ?? null, youtube: l.source === 'youtube', videoId: l.youtubeVideoId ?? null }]),
        );
        const playable = new Set(live.filter((l) => canPlayLines(media.get(l.id))).map((l) => l.id));
        const rows = topMisses(docs, new Set(live.map((l) => l.id)), Number.MAX_SAFE_INTEGER);
        return { media, picked: pickDailyLines(rows, playable, Date.now()) };
      })
      .catch(() => ({ media: new Map<string, LessonMedia>(), picked: [] as MissRow[] })),
    getTalkStore()
      .listMistakes()
      .then((rows) => pickWarmup(rows).length)
      .catch(() => 0),
  ]);
  return { lines: lines.picked, media: lines.media, fixes };
}

/** Today's short review: hear and write a few missed lines, then fix a few Talk mistakes. */
export function DailyView({ plan, onDone }: { plan: DailyPlan; onDone: (result: DailyResult) => void }) {
  const [step, setStep] = useState<'lines' | 'talk'>(plan.lines.length > 0 ? 'lines' : 'talk');
  const [i, setI] = useState(0);
  const right = useRef(0);

  const finish = () => onDone({ right: right.current, total: plan.lines.length });
  const afterLines = () => (plan.fixes > 0 ? setStep('talk') : finish());
  const nextLine = () => (i + 1 < plan.lines.length ? setI(i + 1) : afterLines());

  if (step === 'lines') {
    const row = plan.lines[i];
    return (
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-gray-400">
            Listen and write <span className="ml-1 text-xs text-gray-500 tabular-nums">{i + 1}/{plan.lines.length}</span>
          </h2>
          <button type="button" onClick={afterLines} className="max-md:-m-2.5 max-md:p-2.5 text-xs text-gray-500 hover:text-gray-100">
            Skip
          </button>
        </div>
        <div className="rounded-xl border border-gray-800 bg-gray-900/60">
          <MissPractice
            key={`${row.lessonId}:${row.sentenceId}`}
            row={row}
            lesson={plan.media.get(row.lessonId)}
            closeLabel="next"
            onClose={nextLine}
            onRight={(result) => {
              void saveMissReview(row, result).catch(() => {});
              if (result === 'clean') right.current += 1;
              nextLine();
            }}
          />
        </div>
      </section>
    );
  }

  return <TalkWarmup title="Fix your Talk mistakes" doneLabel="Finish" onDone={finish} />;
}
