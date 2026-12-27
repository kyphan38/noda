'use client';

import { useEffect, useState } from 'react';

import { useConfirm } from '@/components/ConfirmDialog';
import { TalkLearn } from '@/components/talk/TalkLearn';
import { TalkSession } from '@/components/talk/TalkSession';
import { Button } from '@/components/ui/button';
import { Back, Focus, Heading, PageHead } from '@/components/ui/heading';
import { Row, RowList, RowNote, RowText } from '@/components/ui/row';
import { Tabs } from '@/components/ui/tabs';
import { useNavFocus } from '@/hooks/useNavFocus';
import { useTopOnOpen } from '@/hooks/useTopOnOpen';
import { keepWords } from '@/lib/db';
import { ankiFileName, phrasesToAnki } from '@/lib/talk/anki';
import { stageAtLeast, summarizeSets } from '@/lib/talk/phrase-stage';
import { speak } from '@/lib/talk/speak';
import { getTalkStore } from '@/lib/talk/store';
import type { TalkPhrase, TalkPhraseProgress, TalkTopic } from '@/lib/talk/types';
import { cn } from '@/lib/utils';

type Props = { topic: TalkTopic; onBack: () => void; onChange: (t: TalkTopic) => void; onDelete: () => void };

/** One topic, one set at a time: how many phrases you know, and the way into Talk and Learn. */
export function TalkTopicView({ topic, onBack, onChange, onDelete }: Props) {
  useNavFocus();
  useTopOnOpen();
  const confirm = useConfirm();
  const [progress, setProgress] = useState<Map<string, TalkPhraseProgress> | null>(null);
  /** The set on the page; until one is picked, the first that is not learned yet. */
  const [picked, setPicked] = useState<number | null>(null);
  const [openPhrase, setOpenPhrase] = useState<string | null>(null);
  const [learning, setLearning] = useState<number | null>(null);
  const [talking, setTalking] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    getTalkStore()
      .listProgress(topic.id)
      .then((m) => alive && setProgress(m))
      .catch(() => alive && setProgress(new Map()));
    return () => {
      alive = false;
    };
  }, [topic.id]);

  const sets = summarizeSets(topic.phrases, progress ?? new Map());

  if (talking !== null && progress) {
    return <TalkSession topic={topic} setIndex={talking} progress={progress} onProgress={setProgress} onExit={() => setTalking(null)} />;
  }
  if (learning !== null && progress) {
    return (
      <TalkLearn
        topic={topic}
        setIndex={learning}
        progress={progress}
        onProgress={setProgress}
        onExit={() => setLearning(null)}
      />
    );
  }

  /** Downloads this set's phrases you do not own yet as an Anki cards file. */
  const exportAnki = (setIndex: number) => {
    const text = phrasesToAnki(topic.phrases.filter((p) => p.setIndex === setIndex), progress ?? new Map(), topic.level, topic.title);
    if (!text) return window.alert('Every phrase in this set is already yours.');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text + '\n'], { type: 'text/plain' }));
    a.download = ankiFileName(topic.title, setIndex);
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const toggleStar = async (p: TalkPhrase) => {
    const prev = progress?.get(p.id);
    const row = await getTalkStore().setStar(topic.id, p, !prev?.starred, prev);
    setProgress((m) => new Map(m ?? []).set(p.id, row));
    if (row.starred) void keepWords([{ word: p.text, sentence: p.example, meaning: p.meaning, source: 'speak' }]);
  };

  const toggleRemoved = async (phraseId: string, removed: boolean) => {
    const phrases = await getTalkStore().setPhraseRemoved(topic, phraseId, removed);
    onChange({ ...topic, phrases });
  };

  const set = sets.find((s) => s.setIndex === (picked ?? sets.find((x) => x.learned < x.total)?.setIndex)) ?? sets[0];
  const phrases = topic.phrases.filter((p) => p.setIndex === set?.setIndex);

  const remove = async () => {
    if (!(await confirm({ title: `Delete "${topic.title}" and its phrases?`, confirmLabel: 'Delete', destructive: true }))) return;
    await getTalkStore().deleteTopic(topic.id).then(onDelete);
  };

  return (
    <div className="mx-auto w-full max-w-xl pb-10 sm:pb-16">
      <PageHead title={topic.title} back={<Back to="Speak" onClick={onBack} />}>
        With {topic.persona.name}, {topic.persona.role} · {topic.level}
      </PageHead>
      {topic.memory && topic.memory.length > 0 && (
        <p className="mt-2 text-[13px] text-gray-500">
          {topic.persona.name} remembers: {topic.memory.map((m) => m.fact).join(' · ')}{' '}
          <button
            type="button"
            onClick={() => void getTalkStore().forgetMemory(topic.id).then(() => onChange({ ...topic, memory: [] }))}
            className="font-medium text-gray-400 hover:text-gray-100 active:text-gray-100"
          >
            Forget
          </button>
        </p>
      )}

      {progress === null || !set ? (
        <p className="mt-6 breathe text-sm text-gray-500">Loading…</p>
      ) : (
        <div className="mt-6 space-y-8">
          {sets.length > 1 && (
            <Tabs
              label="Phrase sets"
              items={sets.map((s) => ({ id: s.setIndex, label: `Set ${s.setIndex + 1}` }))}
              value={set.setIndex}
              onChange={(i) => {
                setPicked(i);
                setOpenPhrase(null);
              }}
            />
          )}
          <Focus number={set.learned} after={`of ${set.total} phrases learned`}>
            <Button size="main" onClick={() => setTalking(set.setIndex)}>
              Talk
            </Button>
            <Button size="second" variant="quiet" onClick={() => setLearning(set.setIndex)}>
              {set.learned === set.total ? 'Review the phrases' : 'Learn the phrases'}
            </Button>
          </Focus>

          <section className="space-y-2">
            <Heading>Phrases</Heading>
            <RowList>
              {phrases.map((p) => (
                <PhraseRow
                  key={p.id}
                  phrase={p}
                  progress={progress.get(p.id)}
                  open={openPhrase === p.id}
                  onToggle={() => setOpenPhrase(openPhrase === p.id ? null : p.id)}
                  onKeep={() => void toggleStar(p)}
                  onHide={() => void toggleRemoved(p.id, !p.removed)}
                />
              ))}
            </RowList>
            <div className="flex flex-wrap gap-x-5">
              <button type="button" title="A .txt file for /anki-import" onClick={() => exportAnki(set.setIndex)} className={word}>
                Export to Anki
              </button>
              {topic.kind === 'custom' && (
                <button type="button" onClick={() => void remove()} className={word}>
                  Delete topic
                </button>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

const word = 'min-h-11 text-sm text-gray-500 hover:text-gray-100';

/** One phrase: the row opens to an example and what you can do with it. */
function PhraseRow({ phrase: p, progress, open, onToggle, onKeep, onHide }: { phrase: TalkPhrase; progress?: TalkPhraseProgress; open: boolean; onToggle: () => void; onKeep: () => void; onHide: () => void }) {
  const note = p.removed ? 'hidden' : stageAtLeast(progress?.stage, 'recalled') ? 'learned' : null;
  return (
    <li>
      <Row aria-expanded={open} onClick={onToggle}>
        <RowText name={p.text} sub={open ? undefined : p.meaning} className={p.removed ? 'opacity-50' : undefined} />
        {note && <RowNote>{note}</RowNote>}
      </Row>
      {open && (
        <div className="px-2 pb-1">
          <p className="text-[15px] text-gray-300">{p.meaning}</p>
          {p.example && <p className="mt-1 text-[15px] text-gray-400">{p.example}</p>}
          <div className="flex gap-5">
            <button type="button" aria-label={`Play ${p.text}`} onClick={() => speak(p.text)} className={word}>
              Play
            </button>
            <button type="button" aria-pressed={!!progress?.starred} aria-label={progress?.starred ? `Kept ${p.text}` : `Keep ${p.text}`} title="Keep it to practice in Review" onClick={onKeep} className={cn(word, progress?.starred && 'text-gray-100')}>
              {progress?.starred ? 'Kept' : 'Keep'}
            </button>
            <button type="button" onClick={onHide} className={word}>
              {p.removed ? 'Bring back' : 'Hide'}
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
