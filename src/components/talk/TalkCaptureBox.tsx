'use client';

import { useEffect, useState } from 'react';

import { capturesToNotes, cleanCapture, recentCaptures, type TalkCapture } from '@/lib/talk/capture';
import { getTalkStore } from '@/lib/talk/store';
import { Button } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { useKept } from '@/hooks/useKept';
import { Notice } from '@/components/ui/notice';
import { RowList } from '@/components/ui/row';

type Props = {
  busy?: boolean;
  /** Makes a topic from the notes; resolves with its id, or null when it failed. */
  onPractice?: (notes: string) => Promise<string | null>;
};

/** Save something you could not say in a real talk, in a few seconds. Any language. Then practice them as a topic. */
export function TalkCaptureBox({ busy = false, onPractice }: Props) {
  const [rows, setRows] = useState<TalkCapture[]>([]);
  const [text, setText] = useKept('talk.capture', '');
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    getTalkStore()
      .listCaptures()
      .then((r) => alive && setRows(recentCaptures(r)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = cleanCapture(text);
    if (!clean) return setError('Type what you wanted to say.');
    try {
      const row = await getTalkStore().addCapture(clean);
      setRows((r) => recentCaptures([row, ...r]));
      setText('');
    } catch {
      setError('Could not save. Try again.');
    }
  };

  const unused = rows.filter((r) => !r.usedInTopicId);

  const practice = async () => {
    if (!onPractice || unused.length === 0) return;
    const ids = unused.map((r) => r.id);
    const topicId = await onPractice(capturesToNotes(unused));
    if (!topicId) return;
    setRows((r) => r.map((x) => (ids.includes(x.id) ? { ...x, usedInTopicId: topicId } : x)));
    void getTalkStore().markCapturesUsed(ids, topicId).catch(() => {});
  };

  const remove = (id: string) => {
    setRows((r) => r.filter((x) => x.id !== id));
    void getTalkStore().deleteCapture(id).catch(() => {});
  };

  return (
    <section className="mt-8 space-y-2">
      <Heading>Words you could not find</Heading>
      <form onSubmit={save} className="flex gap-2">
        <input
          value={text}
          maxLength={300}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
          placeholder="What could you not say? Any language"
          className="min-w-0 flex-1 rounded-lg border border-gray-800 bg-transparent px-3 text-base text-gray-100 placeholder:text-gray-600 focus:border-gray-500 focus:outline-none h-11"
        />
        <Button type="submit" className="h-auto px-3">
          Save
        </Button>
      </form>
      {error && <Notice>{error}</Notice>}
      {rows.length > 0 && (
        <>
          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={() => setOpen(!open)} className="min-h-11 pr-3 text-sm text-gray-500 hover:text-gray-100">
              {open ? 'Hide' : `Saved (${rows.length})`}
            </button>
            {onPractice && unused.length > 0 && (
              <button type="button" disabled={busy} onClick={() => void practice()} className="min-h-11 pl-3 text-sm text-gray-300 hover:text-gray-100 disabled:cursor-wait">
                Practice these ({unused.length})
              </button>
            )}
          </div>
          {open && (
            <RowList>
              {rows.map((r) => (
                <li key={r.id} className={`flex min-h-11 items-center gap-2 px-2 text-sm ${r.usedInTopicId ? 'text-gray-600' : 'text-gray-300'}`}>
                  <span className="min-w-0 flex-1 py-2">{r.text}</span>
                  <button type="button" aria-label={`Delete ${r.text}`} onClick={() => remove(r.id)} className="min-h-11 pl-3 text-[13px] text-gray-500 hover:text-gray-100">
                    Delete
                  </button>
                </li>
              ))}
            </RowList>
          )}
        </>
      )}
    </section>
  );
}
