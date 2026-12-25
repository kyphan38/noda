'use client';

import { useEffect, useState } from 'react';
import { Volume2 } from 'lucide-react';

import { useConfirm } from '@/components/ConfirmDialog';
import { TalkLearn } from '@/components/talk/TalkLearn';
import { TalkSession } from '@/components/talk/TalkSession';
import { Button } from '@/components/ui/button';
import { useNavFocus } from '@/hooks/useNavFocus';
import { keepWords } from '@/lib/db';
import { ankiFileName, phrasesToAnki } from '@/lib/talk/anki';
import { stageAtLeast, summarizeSets } from '@/lib/talk/phrase-stage';
import { speak } from '@/lib/talk/speak';
import { getTalkStore } from '@/lib/talk/store';
import type { TalkPhrase, TalkPhraseProgress, TalkTopic } from '@/lib/talk/types';

type Props = { topic: TalkTopic; onBack: () => void; onChange: (t: TalkTopic) => void; onDelete: () => void };

/** One topic: its sets, how many phrases of each you know, and the way into Learn. */
export function TalkTopicView({ topic, onBack, onChange, onDelete }: Props) {
  useNavFocus();
  const confirm = useConfirm();
  const [progress, setProgress] = useState<Map<string, TalkPhraseProgress> | null>(null);
  const [openSet, setOpenSet] = useState<number | null>(null);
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

  return (
    <div className="mx-auto w-full max-w-xl pb-10 sm:pb-16 space-y-6">
      <button type="button" onClick={onBack} className="text-sm text-gray-400 hover:text-gray-100">
        ← Topics
      </button>
      <div>
        <h2 className="text-lg font-medium text-gray-100">
          {topic.title} <span className="ml-1 text-xs text-gray-500">{topic.level}</span>
        </h2>
        <p className="text-sm text-gray-400">
          With {topic.persona.name}, {topic.persona.role}
        </p>
        {topic.memory && topic.memory.length > 0 && (
          <p className="mt-1 text-xs text-gray-500">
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
      </div>

      {progress === null ? (
        <p className="breathe text-sm text-gray-500">Loading…</p>
      ) : (
        <>
        <p className="text-sm text-gray-400">Learn the phrases of a set, then use them in a talk. Tap a set to see its phrases.</p>
        <ul className="space-y-3">
          {sets.map((s) => (
            <li key={s.setIndex} className="rounded-xl border border-gray-800 bg-gray-900/60">
              <div className="flex items-center gap-3 px-4 py-3">
                <button type="button" onClick={() => setOpenSet(openSet === s.setIndex ? null : s.setIndex)} className="min-w-0 flex-1 text-left">
                  <span className="text-sm text-gray-100">Set {s.setIndex + 1}</span>
                  <span className="ml-2 text-xs text-gray-500 tabular-nums">
                    {s.learned}/{s.total} learned
                  </span>
                </button>
                <Button onClick={() => setLearning(s.setIndex)} variant="quiet" className="px-3">
                  {s.learned === s.total ? 'Review' : 'Learn'}
                </Button>
                <Button onClick={() => setTalking(s.setIndex)} className="px-3">
                  Talk
                </Button>
              </div>
              {openSet === s.setIndex && (
                <>
                <ul className="divide-y divide-gray-800 border-t border-gray-800">
                  {topic.phrases
                    .filter((p) => p.setIndex === s.setIndex)
                    .map((p) => (
                      <li key={p.id} className={`flex items-center gap-3 px-4 py-2 ${p.removed ? 'opacity-40' : ''}`}>
                        <button type="button" aria-label={`Play ${p.text}`} onClick={() => speak(p.text)} className="text-gray-500 hover:text-gray-100">
                          <Volume2 className="h-4 w-4" />
                        </button>
                        <span className="min-w-0 flex-1">
                          <span className="text-sm text-gray-100">{p.text}</span>
                          {stageAtLeast(progress.get(p.id)?.stage, 'recalled') && <span className="ml-2 text-xs text-gray-400">✓</span>}
                          <span className="block text-xs text-gray-500">{p.meaning}</span>
                        </span>
                        <button
                          type="button"
                          aria-pressed={!!progress.get(p.id)?.starred}
                          aria-label={progress.get(p.id)?.starred ? `Kept ${p.text}` : `Keep ${p.text}`}
                          title="Keep it to practice in Review"
                          onClick={() => void toggleStar(p)}
                          className={`text-xs ${progress.get(p.id)?.starred ? 'text-gray-100' : 'text-gray-500 hover:text-gray-100'}`}
                        >
                          {progress.get(p.id)?.starred ? 'Kept' : 'Keep'}
                        </button>
                        <button type="button" onClick={() => void toggleRemoved(p.id, !p.removed)} className="text-xs text-gray-500 hover:text-gray-100">
                          {p.removed ? 'Bring back' : 'Hide'}
                        </button>
                      </li>
                    ))}
                </ul>
                <button
                  type="button"
                  onClick={() => exportAnki(s.setIndex)}
                  className="w-full border-t border-gray-800 px-4 py-2 text-left text-xs text-gray-500 hover:text-gray-100"
                >
                  Export to Anki (.txt for /anki-import)
                </button>
                </>
              )}
            </li>
          ))}
        </ul>
        </>
      )}

      {topic.kind === 'custom' && (
        <button
          type="button"
          onClick={() => {
            void (async () => {
              if (
                !(await confirm({
                  title: `Delete "${topic.title}" and its phrases?`,
                  confirmLabel: 'Delete',
                  destructive: true,
                }))
              ) {
                return;
              }
              await getTalkStore().deleteTopic(topic.id).then(onDelete);
            })();
          }}
          className="text-xs text-gray-500 hover:text-gray-100"
        >
          Delete topic
        </button>
      )}
    </div>
  );
}
