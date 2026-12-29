'use client';

import React from 'react';
import type { LessonFilePair } from '@/lib/lessonFiles';
import { Button } from '@/components/ui/button';

/** One lesson in a multi-file drop; `error` rows are shown but not created. */
export type BatchRow = LessonFilePair & { error: string | null };

interface NewLessonBatchListProps {
  batch: BatchRow[];
  readyCount: number;
  unmatchedTranscripts: string[];
  isSaving: boolean;
  suggestingIds?: ReadonlySet<string>;
  canSuggest?: boolean;
  isSuggesting?: boolean;
  onSuggestNames?: () => void;
  onRenameRow?: (mediaName: string, nextName: string) => void;
  onClear: () => void;
}

export function NewLessonBatchList({
  batch,
  readyCount,
  unmatchedTranscripts,
  isSaving,
  suggestingIds,
  canSuggest = false,
  isSuggesting = false,
  onSuggestNames,
  onRenameRow,
  onClear,
}: NewLessonBatchListProps) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-gray-400">Lessons ({readyCount})</span>
        <div className="flex items-center gap-2">
          {canSuggest && onSuggestNames && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={onSuggestNames}
              disabled={isSaving || isSuggesting}
            >
              {isSuggesting ? 'Suggesting…' : 'Suggest names'}
            </Button>
          )}
          <Button type="button" variant="ghost" size="xs" onClick={onClear} disabled={isSaving}>
            Clear
          </Button>
        </div>
      </div>
      <ul className="divide-y divide-gray-700/70 rounded-lg border border-gray-700 bg-gray-900">
        {batch.map((row) => {
          const rowBusy = suggestingIds?.has(row.media.name) ?? false;
          const status = rowBusy
            ? 'Suggesting…'
            : row.error ?? (row.transcript ? 'With .srt' : 'No transcript');
          return (
            <li
              key={row.media.name}
              className={`flex items-center gap-3 px-3 py-2 ${row.error && !rowBusy ? 'opacity-70' : ''}`}
            >
              {onRenameRow ? (
                <input
                  type="text"
                  value={row.name}
                  title={row.media.name}
                  aria-label={`Lesson name for ${row.media.name}`}
                  disabled={isSaving || rowBusy}
                  onChange={(e) => onRenameRow(row.media.name, e.target.value)}
                  className="min-w-0 flex-1 rounded bg-transparent px-1.5 py-1 text-sm text-gray-100 outline-none border border-transparent focus:border-gray-600 focus:bg-gray-950 disabled:opacity-60"
                />
              ) : (
                <span className="min-w-0 flex-1 truncate text-sm text-gray-100" title={row.media.name}>
                  {row.name}
                </span>
              )}
              <span className="shrink-0 text-xs text-gray-400">{status}</span>
            </li>
          );
        })}
      </ul>
      {unmatchedTranscripts.length > 0 && (
        <p className="mt-2 text-xs text-gray-500" title={unmatchedTranscripts.join('\n')}>
          {unmatchedTranscripts.length} .srt without matching media
        </p>
      )}
    </div>
  );
}
