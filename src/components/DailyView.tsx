'use client';

import { useRef, useState } from 'react';

import { canPlayLines, type LessonMedia } from '@/components/LineClip';
import { MissPractice } from '@/components/MissPractice';
import { Back, HeadWord, PageHead } from '@/components/ui/heading';
import { TalkWarmup } from '@/components/talk/TalkWarmup';
import { WordReview } from '@/components/words/WordReview';
import { pickDailyLines } from '@/lib/daily-queue';
import { listLessonsFirestore, listMissesFirestore, listVocab, makeMissingSets, saveMissReview } from '@/lib/db';
import { topMisses, type MissRow } from '@/lib/dictation-misses';
import { patternLabel, pickWarmup } from '@/lib/talk/mistake-bank';
import { getTalkStore } from '@/lib/talk/store';
import { isLearning, pickDailyWords } from '@/lib/vocab/schedule';
import { nameOf, type ReadyWord } from '@/lib/vocab/types';

export type DailyPlan = { lines: MissRow[]; media: Map<string, LessonMedia>; words: ReadyWord[]; fixes: number; topMistake: string | null; nextWord: string | null };
/** What was right, one entry for each part that was there. */
export type DailyResult = { what: 'lines' | 'words'; right: number; total: number }[];

/** What waits for review now: missed dictation lines, kept words, then Talk mistakes. With it, one thing to say about each list. */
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
        const picked = pickDailyWords(all, Date.now());
        const next = picked[0] ?? all.filter(isLearning).sort((a, b) => a.due - b.due)[0];
        return { picked, next: next ? nameOf(next) : null };
      })
      .catch(() => ({ picked: [] as ReadyWord[], next: null })),
    getTalkStore()
      .listMistakes()
      .then((rows) => {
        const top = rows.filter((m) => !m.graduated).sort((a, b) => b.hits - a.hits)[0];
        return { count: pickWarmup(rows).length, top: top ? patternLabel(top.pattern) : null };
      })
      .catch(() => ({ count: 0, top: null })),
  ]);
  return { lines: lines.picked, media: lines.media, words: words.picked, fixes: fixes.count, topMistake: fixes.top, nextWord: words.next };
}

/** Today's short review: hear and write a few missed lines, think about a few words, then fix a few Talk mistakes. */
export function DailyView({ plan, onLeave, onDone }: { plan: DailyPlan; /** Out before the end: every answer so far is saved. */ onLeave: () => void; onDone: (result: DailyResult) => void }) {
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

  const back = <Back to="Review" onClick={onLeave} />;

  if (step === 'lines') {
    const row = plan.lines[i];
    return (
      <section className="space-y-6">
        <PageHead title="Listen and write" back={back} action={<HeadWord onClick={afterLines}>Skip</HeadWord>}>
          {i + 1} of {plan.lines.length} · {plan.media.get(row.lessonId)?.name ?? row.lessonName}
        </PageHead>
        <MissPractice
          key={`${row.lessonId}:${row.sentenceId}`}
          row={row}
          lesson={plan.media.get(row.lessonId)}
          onNext={nextLine}
          onRight={(result) => {
            void saveMissReview(row, result).catch(() => {});
            if (result === 'clean') right.current += 1;
            nextLine();
          }}
        />
      </section>
    );
  }

  if (step === 'words')
    return (
      <WordReview
        words={plan.words}
        media={plan.media}
        back={back}
        onDone={(n) => {
          wordsRight.current = n;
          afterWords();
        }}
      />
    );

  return <TalkWarmup title="Fix your mistakes" doneLabel="Finish" skipLabel="Skip" back={back} onDone={finish} />;
}
