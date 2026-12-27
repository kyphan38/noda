'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';

import { TalkDrill } from '@/components/talk/TalkDrill';
import { TalkMatching } from '@/components/talk/TalkMatching';
import { useTopOnOpen } from '@/hooks/useTopOnOpen';
import { Button } from '@/components/ui/button';
import { Back, Focus, Heading } from '@/components/ui/heading';
import { RowList, RowNote, RowText } from '@/components/ui/row';
import { markPracticed } from '@/lib/db';
import { matchingRounds } from '@/lib/talk/learn-queue';
import { addMisses, isUsableState, phraseSetKey, stateLabel, type LearnState } from '@/lib/talk/learn-state';
import { speak } from '@/lib/talk/speak';
import { getTalkStore } from '@/lib/talk/store';
import type { PhraseStage, TalkPhrase, TalkPhraseProgress, TalkTopic } from '@/lib/talk/types';

type Step = 'cards' | 'match' | 'drill' | 'done';
const STEPS: { id: Step; label: string }[] = [
  { id: 'cards', label: 'Cards' },
  { id: 'match', label: 'Match' },
  { id: 'drill', label: 'Recall' },
];

type Props = {
  topic: TalkTopic;
  setIndex: number;
  progress: Map<string, TalkPhraseProgress>;
  onProgress: (m: Map<string, TalkPhraseProgress>) => void;
  onExit: () => void;
};

/** Learn one set: read the cards, match phrases to meanings, then recall each one until none is wrong. */
export function TalkLearn({ topic, setIndex, progress, onProgress, onExit }: Props) {
  useTopOnOpen();
  const phrases = useMemo(() => topic.phrases.filter((p) => p.setIndex === setIndex && !p.removed), [topic.phrases, setIndex]);
  const [step, setStep] = useState<Step>('cards');
  const [misses, setMisses] = useState<Record<string, number>>({});
  const [loaded, setLoaded] = useState(false);
  /** The saved place this visit started from (handed to Match or Recall once). */
  const [resume, setResume] = useState<LearnState | null>(null);
  /** Bumped by Start over, so Match and Recall start fresh. */
  const [run, setRun] = useState(0);
  const saved = useRef<LearnState | null>(null);
  const setKey = useMemo(() => phraseSetKey(phrases), [phrases]);

  // Go on from where you stopped on this set, if the set has not changed since.
  useEffect(() => {
    let alive = true;
    getTalkStore()
      .getLearnState(topic.id, setIndex)
      .catch(() => null)
      .then((st) => {
        if (!alive) return;
        if (isUsableState(st, phrases)) {
          saved.current = st;
          setResume(st);
          setMisses(st.matchMisses);
          setStep(st.step);
        }
        setLoaded(true);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topic.id, setIndex]);

  const persist = (patch: Partial<LearnState>) => {
    const next: LearnState = { setKey, step: 'match', matchOrder: [], matchRound: 0, matchMisses: {}, ...saved.current, ...patch, updatedAt: Date.now() };
    saved.current = next;
    void getTalkStore().saveLearnState(topic.id, setIndex, next).catch(() => {});
  };
  const forget = () => {
    saved.current = null;
    void getTalkStore().clearLearnState(topic.id, setIndex).catch(() => {});
  };
  const startOver = () => {
    forget();
    setResume(null);
    setMisses({});
    setRun((n) => n + 1);
    setStep('cards');
  };

  const save = (stage: PhraseStage) => {
    // Progress is a nice-to-have: a failed write must not stop the lesson.
    void getTalkStore()
      .saveStages(topic.id, phrases, stage, progress)
      .then(onProgress)
      .catch((e) => console.warn('[talk] progress save failed', e));
  };

  return (
    <div className="mx-auto w-full max-w-xl pb-10 sm:pb-16 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Back to={topic.title} onClick={onExit} />
        <ol className="flex shrink-0 gap-3 text-[13px]">
          {STEPS.map((s) => (
            <li key={s.id} className={step === s.id ? 'text-gray-100' : 'text-gray-600'}>
              {s.label}
            </li>
          ))}
        </ol>
      </div>

      {!loaded && <p className="breathe text-sm text-gray-500">Loading…</p>}
      {loaded && resume && step !== 'done' && step !== 'cards' && (
        <p className="text-xs text-gray-500">
          You are back where you stopped: {stateLabel(resume, matchingRounds(phrases).length)}.{' '}
          <button type="button" onClick={startOver} className="font-medium text-gray-400 hover:text-gray-100 active:text-gray-100">
            Start over
          </button>
        </p>
      )}
      {loaded && step === 'cards' && <Cards phrases={phrases} onStart={() => setStep('match')} />}
      {step === 'match' && (
        <TalkMatching
          key={`m${run}`}
          phrases={phrases}
          resume={resume?.step === 'match' ? { order: resume.matchOrder, round: resume.matchRound, misses: resume.matchMisses } : undefined}
          onRound={(p) => persist({ step: 'match', matchOrder: p.order, matchRound: p.round, matchMisses: p.misses, queue: undefined })}
          onDone={(m) => {
            setMisses(m);
            save('recognized');
            persist({ step: 'drill', matchMisses: m });
            setStep('drill');
          }}
        />
      )}
      {step === 'drill' && (
        <TalkDrill
          key={`d${run}`}
          phrases={phrases}
          resume={resume?.step === 'drill' ? resume.queue : undefined}
          onQueue={(q) => persist({ step: 'drill', queue: q })}
          onDone={(m) => {
            setMisses((prev) => addMisses(prev, m));
            save('recalled');
            markPracticed('talk', `learn:${topic.id}:${setIndex}`);
            forget();
            setStep('done');
          }}
        />
      )}
      {step === 'done' && <Done phrases={phrases} misses={misses} onAgain={startOver} onExit={onExit} />}
    </div>
  );
}

function Cards({ phrases, onStart }: { phrases: TalkPhrase[]; onStart: () => void }) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-400">Read each phrase and listen to it. Then match the phrases to their meanings, and say them without help.</p>
      <RowList>
        {phrases.map((p) => (
          <li key={p.id} className="px-2 py-3">
            <div className="flex items-center gap-1">
              <button type="button" aria-label={`Play ${p.text}`} onClick={() => speak(p.text)} className="-ml-3 flex size-11 shrink-0 items-center justify-center text-gray-500 hover:text-gray-100">
                <Volume2 className="h-4 w-4" />
              </button>
              <span className="text-base text-gray-100">{p.text}</span>
              {p.ipa && <span className="font-mono text-xs text-gray-500">{p.ipa}</span>}
            </div>
            <p className="text-sm text-gray-400">{p.meaning}</p>
            {p.example && (
              <button type="button" onClick={() => speak(p.example)} className="mt-1 text-left text-sm italic text-gray-500 hover:text-gray-300 max-md:min-h-11">
                {p.example}
              </button>
            )}
          </li>
        ))}
      </RowList>
      <Button onClick={onStart} size="main">
        Start matching
      </Button>
    </div>
  );
}

function Done({ phrases, misses, onAgain, onExit }: { phrases: TalkPhrase[]; misses: Record<string, number>; onAgain: () => void; onExit: () => void }) {
  const hard = phrases.filter((p) => (misses[p.id] ?? 0) > 0).sort((a, b) => (misses[b.id] ?? 0) - (misses[a.id] ?? 0));
  return (
    <div className="space-y-6">
      <Focus number={phrases.length} after="phrases learned" />
      {hard.length > 0 && (
        <div>
          <Heading note="wrong answers" className="mb-2">Hardest for you</Heading>
          <RowList>
            {hard.slice(0, 5).map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-2 py-3">
                <RowText name={p.text} />
                <RowNote>{misses[p.id]}</RowNote>
              </li>
            ))}
          </RowList>
        </div>
      )}
      <div className="space-y-2.5">
        <Button onClick={onExit} size="main">
          Done
        </Button>
        <Button onClick={onAgain} variant="quiet" size="second">
          Learn again
        </Button>
      </div>
    </div>
  );
}
