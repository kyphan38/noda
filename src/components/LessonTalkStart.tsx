'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import { useConfirm } from '@/components/ConfirmDialog';
import { Notice } from '@/components/ui/notice';
import { Button } from '@/components/ui/button';
import { getLessonMisses, listWordsForSentences } from '@/lib/db';
import { buildLessonNotes, lessonTopicId } from '@/lib/lesson-talk';
import { readTalkLevel } from '@/lib/talk/prefs';
import { getTalkStore } from '@/lib/talk/store';
import type { TalkTopic } from '@/lib/talk/types';
import type { Sentence } from '@/types';
import { userMessage } from '@/shared/errors/networkError';

type Lesson = { id: string; name: string };

/** Makes (once) or opens the Talk topic built from this lesson, then goes to Talk. */
export function LessonTalkStart({ lesson, transcript }: { lesson: Lesson; transcript: Sentence[] }) {
  const router = useRouter();
  const confirm = useConfirm();
  const topicId = lessonTopicId(lesson.id);
  // undefined while checking whether the topic exists.
  const [topic, setTopic] = useState<TalkTopic | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getTalkStore()
      .getTopic(topicId)
      .catch(() => null)
      .then((t) => alive && setTopic(t));
    return () => {
      alive = false;
    };
  }, [topicId]);

  const open = () => router.push(`/talk/?topic=${encodeURIComponent(topicId)}`);

  const make = async (again: boolean) => {
    if (
      again &&
      !(await confirm({
        title: 'Make a new talk? The old one and its phrases go away.',
        confirmLabel: 'Make new',
        destructive: true,
      }))
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const store = getTalkStore();
      if (again) await store.deleteTopic(topicId);
      // No sign-in (E2E) or a failed read: build from the transcript alone.
      const [doc, words] = await Promise.all([
        getLessonMisses(lesson.id).catch(() => null),
        listWordsForSentences(transcript.map((s) => s.text)).catch(() => []),
      ]);
      const misses = Object.entries(doc?.items ?? {}).map(([id, it]) => ({ sentenceId: Number(id), n: it?.n ?? 0, text: it?.text ?? '' }));
      const { notes, targets } = buildLessonNotes(transcript, misses, words);
      await store.ensureTopic({
        topicId,
        kind: 'custom',
        title: lesson.name.trim().slice(0, 80) || 'Lesson',
        description: '',
        level: readTalkLevel(),
        notes,
        notesKind: 'lesson',
        lessonId: lesson.id,
        targets,
      });
      open();
    } catch (e) {
      setError(userMessage(e, 'Could not make the talk.'));
      setBusy(false);
    }
  };

  if (topic === undefined) return null;

  return (
    <div className="space-y-2">
      <p className="text-center text-sm text-gray-400">Talk about this clip, using the lines and words you missed.</p>
      {topic ? (
        <>
          <Button onClick={open} disabled={busy} size="lg" className="w-full">
            Open the talk
          </Button>
          <Button onClick={() => void make(true)} disabled={busy} variant="quiet" size="lg" className="w-full">
            {busy ? 'Making the talk...' : 'Make a new one'}
          </Button>
        </>
      ) : (
        <Button onClick={() => void make(false)} disabled={busy} size="lg" className="w-full">
          {busy ? 'Making the talk...' : 'Make the talk'}
        </Button>
      )}
      {error && <Notice className="text-center">{error}</Notice>}
    </div>
  );
}
