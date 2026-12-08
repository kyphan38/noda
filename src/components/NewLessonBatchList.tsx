'use client';

import React from 'react';
import { Check, Music2 } from 'lucide-react';
import type { LessonFilePair } from '@/lib/lessonFiles';
import { Button } from '@/components/ui/button';

/** One lesson in a multi-file drop; `error` rows are shown but not created. */
export type BatchRow = LessonFilePair & { error: string | null };

interface NewLessonBatchListProps {
  batch: BatchRow[];
  readyCount: number;
  unmatchedTranscripts: string[];
  isSaving: boolean;
  onClear: () => void;
}

export function NewLessonBatchList({
  batch,
  readyCount,
  unmatchedTranscripts,
  isSaving,
  onClear,
}: NewLessonBatchListProps) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-medium text-gray-400">Lessons ({readyCount})</span>
        <Button type="button" variant="ghost" size="xs" onClick={onClear} disabled={isSaving}>
          Clear
        </Button>
      </div>
      <ul className="divide-y divide-gray-700/70 rounded-lg border border-gray-700 bg-gray-900">
        {batch.map((row) => (
          <li key={row.media.name} className={`flex items-center gap-3 px-3 py-2 ${row.error ? 'opacity-50' : ''}`}>
            <Music2 size={14} className="shrink-0 text-gray-500" aria-hidden />
            <span className="min-w-0 flex-1 truncate text-sm text-gray-100" title={row.media.name}>
              {row.name}
            </span>
            <span className="shrink-0 text-xs text-gray-400">
              {row.error ?? (row.transcript ? (
                <span className="inline-flex items-center gap-1"><Check size={12} aria-hidden /> .srt</span>
              ) : 'No transcript')}
            </span>
          </li>
        ))}
      </ul>
      {unmatchedTranscripts.length > 0 && (
        <p className="mt-2 text-xs text-gray-500" title={unmatchedTranscripts.join('\n')}>
          {unmatchedTranscripts.length} .srt without matching media
        </p>
      )}
    </div>
  );
}
