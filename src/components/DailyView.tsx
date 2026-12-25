'use client';

import { useRef, useState } from 'react';

import { canPlayLines, type LessonMedia } from '@/components/LineClip';
import { MissPractice } from '@/components/MissPractice';
import { TalkWarmup } from '@/components/talk/TalkWarmup';
import { WordReview } from '@/components/words/WordReview';
import { pickDailyLines } from '@/lib/daily-queue';
import { listLessonsFirestore, listMissesFirestore, listVocab, makeMissingSets, saveMissReview } from '@/lib/db';
import { topMisses, type MissRow } from '@/lib/dictation-misses';
import { pickWarmup } from '@/lib/talk/mistake-bank';
import { getTalkStore } from '@/lib/talk/store';
import { pickDailyWords } from '@/lib/vocab/schedule';
import type { ReadyWord } from '@/lib/vocab/types';

export type DailyPlan = { lines: MissRow[]; media: Map<string, LessonMedia>; words: ReadyWord[]; fixes: number };
/** What was right, one entry for each part that was there. */
export type DailyResult = { what: 'lines' | 'words'; right: number; total: number }[];

/** What waits for review now: missed dictation lines, kept words, then Talk mistakes. */
export async function loadDailyPlan(): Promise<DailyPlan> {
  const [lines, words, fixes] = await Promise.all([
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
    listVocab()
      .then((all) => {
        makeMissingSets(all);
        return pickDailyWords(all, Date.now());
      })
      .catch(() => [] as ReadyWord[]),
    getTalkStore()
      .listMistakes()
      .then((rows) => pickWarmup(rows).length)
      .catch(() => 0),
  ]);
  return { lines: lines.picked, media: lines.media, words, fixes };
}

/** Today's short review: hear and write a few missed lines, think about a few words, then fix a few Talk mistakes. */
export function DailyView({ plan, onDone }: { plan: DailyPlan; onDone: (result: DailyResult) => void }) {
  const [step, setStep] = useState<'lines' | 'words' | 'talk'>(plan.lines.length > 0 ? 'lines' : plan.words.length > 0 ? 'words' : 'talk');
  const [i, setI] = useState(0);
  const right = useRef(0);

  const wordsRight = useRef(0);

  const finish = () =>
    onDone(
      [
        { what: 'lines' as const, right: right.current, total: plan.lines.length },
        { what: 'words' as const, right: wordsRight.current, total: plan.words.length },
      ].filter((r) => r.total > 0),
    );
  const afterWords = () => (plan.fixes > 0 ? setStep('talk') : finish());
  const afterLines = () => (plan.words.length > 0 ? setStep('words') : afterWords());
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

  if (step === 'words')
    return (
      <WordReview
        words={plan.words}
        media={plan.media}
        onDone={(n) => {
          wordsRight.current = n;
          afterWords();
        }}
      />
    );

  return <TalkWarmup title="Fix your Talk mistakes" doneLabel="Finish" onDone={finish} />;
}
