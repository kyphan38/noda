'use client';

import { useState } from 'react';

import { findInternalData } from '@/lib/talk/internal-data';

/** Your own topic. `initial` comes from a navi link; it is checked like typed text. */
export function NewTopicForm({
  busy,
  initial,
  onCreate,
}: {
  busy: boolean;
  initial?: { title: string; notes: string };
  onCreate: (title: string, description: string, notes: string) => Promise<unknown>;
}) {
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [showNotes, setShowNotes] = useState(!!initial?.notes);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Work notes must not carry bank data; the server checks again.
  const leaks = findInternalData([title, description, notes].join('\n'));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (leaks.length) return;
    if (!title.trim()) {
      setError('Enter a topic first.');
      return;
    }
    // Clear the form only once the topic exists; a failed call keeps what was typed.
    void onCreate(title.trim(), description.trim(), notes.trim()).then((made) => {
      if (!made) return;
      setNotes('');
      setShowNotes(false);
      setTitle('');
      setDescription('');
    });
  };

  return (
    <form onSubmit={submit} className="space-y-2 rounded-xl border border-gray-800 bg-gray-900/60 p-4">
      <input
        value={title}
        maxLength={80}
        onChange={(e) => {
          setTitle(e.target.value);
          setError(null);
        }}
        placeholder="Your own topic: Ask my neighbor to turn the music down"
        className="w-full rounded-lg border border-gray-800 bg-transparent px-3 py-2 text-sm text-gray-100 placeholder:text-gray-600 focus:border-gray-500 focus:outline-none"
      />
      <textarea
        value={description}
        maxLength={400}
        rows={2}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Details (optional)"
        className="w-full resize-none rounded-lg border border-gray-800 bg-transparent px-3 py-2 text-sm text-gray-100 placeholder:text-gray-600 focus:border-gray-500 focus:outline-none"
      />
      {showNotes ? (
        <textarea
          value={notes}
          maxLength={2000}
          rows={5}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Paste your notes: an agenda, a ticket, what happened. The talk is built from them."
          className="w-full resize-y rounded-lg border border-gray-800 bg-transparent px-3 py-2 text-sm text-gray-100 placeholder:text-gray-600 focus:border-gray-500 focus:outline-none"
        />
      ) : (
        <button type="button" onClick={() => setShowNotes(true)} className="text-xs text-gray-500 hover:text-gray-100">
          + Add your notes (meeting prep)
        </button>
      )}
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-red-400">{leaks.length ? `Remove ${leaks.join(', ')} first.` : error}</span>
        <button type="submit" disabled={busy || leaks.length > 0} className="rounded-lg bg-gray-100 font-medium text-gray-900 hover:bg-white px-3 py-1.5 text-sm disabled:opacity-50">
          Make topic
        </button>
      </div>
    </form>
  );
}
