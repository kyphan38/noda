'use client';

import { useState } from 'react';

import { findInternalData } from '@/lib/talk/internal-data';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';

export type TopicDraft = { title: string; description: string; notes: string };
export const EMPTY_DRAFT: TopicDraft = { title: '', description: '', notes: '' };

const field = 'w-full rounded-lg border border-gray-800 bg-transparent px-3 text-base text-gray-100 placeholder:text-gray-600 focus:border-gray-500 focus:outline-none';

/** Your own topic. The text lives in the page, so closing the sheet keeps it. A draft from a navi link is checked like typed text. */
export function NewTopicForm({
  busy,
  draft,
  onDraft,
  problem,
  onCreate,
}: {
  busy: boolean;
  draft: TopicDraft;
  onDraft: (d: TopicDraft) => void;
  /** Why the last try failed. */
  problem: string | null;
  onCreate: (d: TopicDraft) => Promise<void>;
}) {
  const [showNotes, setShowNotes] = useState(!!draft.notes);
  const [empty, setEmpty] = useState(false);

  // Work notes must not carry bank data; the server checks again.
  const leaks = findInternalData([draft.title, draft.description, draft.notes].join('\n'));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (leaks.length) return;
    if (!draft.title.trim()) return setEmpty(true);
    void onCreate({ title: draft.title.trim(), description: draft.description.trim(), notes: draft.notes.trim() });
  };

  return (
    <form onSubmit={submit} className="space-y-2.5">
      <input
        value={draft.title}
        maxLength={80}
        aria-label="Topic"
        onChange={(e) => {
          onDraft({ ...draft, title: e.target.value });
          setEmpty(false);
        }}
        placeholder="Ask my neighbor to turn the music down"
        className={`${field} h-12`}
      />
      <textarea
        value={draft.description}
        maxLength={400}
        rows={2}
        aria-label="Details"
        onChange={(e) => onDraft({ ...draft, description: e.target.value })}
        placeholder="Details (optional)"
        className={`${field} resize-none py-2.5`}
      />
      {showNotes ? (
        <textarea
          value={draft.notes}
          maxLength={2000}
          rows={5}
          aria-label="Your notes"
          onChange={(e) => onDraft({ ...draft, notes: e.target.value })}
          placeholder="An agenda, a ticket, what happened"
          className={`${field} resize-y py-2.5`}
        />
      ) : (
        <button type="button" onClick={() => setShowNotes(true)} className="min-h-11 pr-3 text-sm text-gray-400 hover:text-gray-100">
          Add your notes
        </button>
      )}
      <Notice>{leaks.length ? `Remove ${leaks.join(', ')} first.` : empty ? 'Enter a topic first.' : problem}</Notice>
      <Button type="submit" size="main" disabled={busy || leaks.length > 0}>
        {busy ? 'Making…' : 'Make topic'}
      </Button>
    </form>
  );
}
