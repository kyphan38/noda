'use client';

import React, { useState } from 'react';
import { isKnown, soundKey, type KnownSounds } from '@/lib/known-sounds';
import { NOTE_LABEL, noteBadgeClass } from '@/lib/shadowingChunks';
import type { ShadowingNote } from '@/types';

const wordClass = 'rounded-md px-1.5 py-1 text-xs text-gray-400 transition-colors hover:bg-gray-800 hover:text-gray-200 max-md:min-h-9';

interface ShadowingNotesProps {
  notes: ShadowingNote[];
  known: KnownSounds;
  /** Marks a sound as known in every lesson, or takes the mark off. */
  onSetKnown: (key: string, on: boolean) => void;
}

/** The notes of one line. Sounds marked "Got it" are folded into one line at the end. */
export function ShadowingNotes({ notes, known, onSetKnown }: ShadowingNotesProps) {
  const [open, setOpen] = useState(false);
  const fresh = notes.filter((n) => !isKnown(known, n));
  const folded = notes.filter((n) => isKnown(known, n));
  // The last known sound was shown again: the next "Got it" folds instead of landing in an open list.
  if (open && folded.length === 0) setOpen(false);
  return (
    <>
      {fresh.map((note, i) => (
        <NoteRow key={i} note={note} known={false} onSetKnown={onSetKnown} />
      ))}
      {folded.length > 0 && (
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`-ml-1.5 w-fit shrink-0 ${wordClass}`}>
          {folded.length} known {folded.length === 1 ? 'sound' : 'sounds'}
        </button>
      )}
      {open && folded.map((note, i) => <NoteRow key={`known-${i}`} note={note} known onSetKnown={onSetKnown} />)}
    </>
  );
}

function NoteRow({ note, known, onSetKnown }: { note: ShadowingNote; known: boolean; onSetKnown: (key: string, on: boolean) => void }) {
  const hasExample = !!note.text;
  const key = soundKey(note);
  return (
    <div className="flex items-start gap-2">
      <span
        className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10px] whitespace-nowrap ${noteBadgeClass(
          note.type
        )}`}
      >
        {NOTE_LABEL[note.type] ?? note.type}
      </span>
      <div className="min-w-0 flex-1">
        {/* Emphasis goes on `sounds` - the form to imitate - not on the written words. */}
        {hasExample && (
          <div className="text-sm leading-snug text-gray-400">
            <span>{note.text}</span>
            {note.via && (
              <>
                <span className="text-gray-600"> → </span>
                <span className="text-gray-500">{note.via}</span>
              </>
            )}
            {note.sounds && <span className="text-gray-600"> → </span>}
            {note.sounds && <span className="font-medium text-gray-100">“{note.sounds}”</span>}
            {note.ipa && <span className="ml-1 font-mono text-[11px] text-gray-500">{note.ipa}</span>}
          </div>
        )}
        <div className="text-[13px] leading-snug text-gray-400">{note.why}</div>
      </div>
      {key && (
        <button type="button" onClick={() => onSetKnown(key, !known)} className={`-mt-0.5 shrink-0 whitespace-nowrap ${wordClass}`}>
          {known ? 'Show again' : 'Got it'}
        </button>
      )}
    </div>
  );
}
