'use client';

import React, { useMemo, useState } from 'react';
import { ModalShell } from '@/components/ModalShell';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  chunkLessonsForNaming,
  isGenericLessonName,
  resolveUniqueRenames,
} from '@/lib/lessonName';
import { suggestNamesForLessonIds } from '@/lib/suggestLessonNames';
import { userMessage } from '@/shared/errors/networkError';
import type { LessonSummary } from '@/types';

interface RenameLessonsModalProps {
  lessons: LessonSummary[];
  onRenameLesson: (id: string, name: string) => Promise<void> | void;
  onNotify?: (message: string, type: 'success' | 'error' | 'info') => void;
  onClose: () => void;
}

export function RenameLessonsModal({
  lessons,
  onRenameLesson,
  onNotify,
  onClose,
}: RenameLessonsModalProps) {
  const ordered = useMemo(() => {
    return [...lessons].sort((a, b) => {
      const ag = isGenericLessonName(a.name) ? 0 : 1;
      const bg = isGenericLessonName(b.name) ? 0 : 1;
      if (ag !== bg) return ag - bg;
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    });
  }, [lessons]);

  const genericIds = useMemo(
    () => ordered.filter((l) => isGenericLessonName(l.name)).map((l) => l.id),
    [ordered]
  );

  const [selected, setSelected] = useState<Set<string>>(() => new Set(genericIds));
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [suggestProgress, setSuggestProgress] = useState<{ done: number; total: number } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isBusy = suggestProgress !== null || isSaving;

  const selectedLessons = useMemo(
    () => ordered.filter((l) => selected.has(l.id)),
    [ordered, selected]
  );

  const pendingRenames = useMemo(() => {
    const items = selectedLessons
      .filter((l) => Object.prototype.hasOwnProperty.call(drafts, l.id))
      .map((l) => ({
        id: l.id,
        currentName: l.name,
        nextName: drafts[l.id] ?? '',
      }));
    return resolveUniqueRenames(items, lessons);
  }, [selectedLessons, drafts, lessons]);

  const toggleOne = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSuggest = async () => {
    if (isBusy || selectedLessons.length === 0) return;
    setError(null);
    const batches = chunkLessonsForNaming(selectedLessons);
    const total = selectedLessons.length;
    let done = 0;
    setSuggestProgress({ done, total });

    try {
      for (const batch of batches) {
        const ids = batch.map((b) => b.id);
        let results;
        try {
          results = await suggestNamesForLessonIds(ids);
        } catch (err) {
          const code = (err as { code?: string })?.code ?? '';
          const msg = userMessage(err, 'Could not suggest names.');
          setError(msg);
          if (code.includes('resource-exhausted')) break;
          setReasons((prev) => {
            const next = { ...prev };
            for (const id of ids) next[id] = msg;
            return next;
          });
          done += ids.length;
          setSuggestProgress({ done, total });
          continue;
        }
        setDrafts((prev) => {
          const next = { ...prev };
          for (const r of results) {
            if (r.name) next[r.id] = r.name;
          }
          return next;
        });
        setReasons((prev) => {
          const next = { ...prev };
          for (const r of results) {
            if (r.name) delete next[r.id];
            else if (r.reason) next[r.id] = r.reason;
          }
          return next;
        });
        done += ids.length;
        setSuggestProgress({ done, total });
      }
    } finally {
      setSuggestProgress(null);
    }
  };

  const handleSave = async () => {
    if (isBusy || pendingRenames.length === 0) return;
    setIsSaving(true);
    setError(null);
    try {
      const results = await Promise.allSettled(
        pendingRenames.map((r) => Promise.resolve(onRenameLesson(r.id, r.name)))
      );
      const ok = results.filter((r) => r.status === 'fulfilled').length;
      const failed = results.length - ok;
      if (failed === 0) {
        onNotify?.(`Renamed ${ok} ${ok === 1 ? 'lesson' : 'lessons'}.`, 'success');
        onClose();
      } else {
        setError(`Renamed ${ok}; ${failed} failed.`);
        onNotify?.(`Renamed ${ok}; ${failed} failed.`, 'error');
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ModalShell
      onClose={() => !isBusy && onClose()}
      labelledBy="noda-rename-lessons-title"
      backdropClassName="bg-black/80 backdrop-blur-sm z-50 p-4"
      panelClassName="relative flex flex-col bg-gray-900 rounded-xl p-6 max-w-xl w-full max-h-[85vh] border border-gray-700/80"
      closeOnBackdrop={!isBusy}
    >
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 id="noda-rename-lessons-title" className="text-xl font-semibold text-gray-100">
          Rename lessons
        </h2>
        <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={isBusy}>
          Close
        </Button>
      </div>

      {error && (
        <Alert variant="destructive" className="mb-3">
          <AlertTitle>Rename</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-800">
        <div className="flex items-center gap-3 text-xs text-gray-400">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => setSelected(new Set(genericIds))}
            className="hover:text-gray-100 disabled:opacity-50"
          >
            Generic ({genericIds.length})
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => setSelected(new Set(ordered.map((l) => l.id)))}
            className="hover:text-gray-100 disabled:opacity-50"
          >
            All
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => setSelected(new Set())}
            className="hover:text-gray-100 disabled:opacity-50"
          >
            None
          </button>
          <span className="text-gray-500 tabular-nums">{selected.size} selected</span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isBusy || selected.size === 0}
          onClick={() => void handleSuggest()}
        >
          {suggestProgress
            ? `Suggesting ${suggestProgress.done}/${suggestProgress.total}…`
            : 'Suggest names'}
        </Button>
      </div>

      <ul className="flex-1 min-h-0 overflow-y-auto divide-y divide-gray-800 my-2">
        {ordered.map((lesson) => {
          const checked = selected.has(lesson.id);
          const hasDraft = Object.prototype.hasOwnProperty.call(drafts, lesson.id);
          const reason = reasons[lesson.id];
          return (
            <li key={lesson.id} className="py-2.5 flex items-start gap-3">
              <input
                type="checkbox"
                checked={checked}
                disabled={isBusy}
                onChange={() => toggleOne(lesson.id)}
                aria-label={`Select ${lesson.name}`}
                className="mt-1 h-4 w-4 shrink-0 accent-gray-200"
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="truncate text-sm text-gray-200" title={lesson.name}>
                    {lesson.name}
                  </span>
                  {lesson.totalSentences <= 0 && (
                    <span className="shrink-0 text-xs text-gray-500">No transcript · audio</span>
                  )}
                </div>
                {hasDraft && (
                  <input
                    type="text"
                    value={drafts[lesson.id]}
                    disabled={isBusy}
                    aria-label={`New name for ${lesson.name}`}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDrafts((prev) => ({ ...prev, [lesson.id]: val }));
                      if (!selected.has(lesson.id) && val.trim()) {
                        setSelected((prev) => new Set(prev).add(lesson.id));
                      }
                    }}
                    className="w-full rounded-md border border-gray-700 bg-gray-950 px-2.5 py-1.5 text-sm text-gray-100 outline-none focus:border-gray-500"
                  />
                )}
                {!hasDraft && reason && (
                  <p className="text-xs text-gray-500">{reason}</p>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-800">
        <Button type="button" variant="ghost" onClick={onClose} disabled={isBusy}>
          Cancel
        </Button>
        <Button
          type="button"
          variant="default"
          disabled={isBusy || pendingRenames.length === 0}
          onClick={() => void handleSave()}
        >
          {isSaving ? 'Saving…' : `Save ${pendingRenames.length}`}
        </Button>
      </div>
    </ModalShell>
  );
}
