'use client';

import { useCallback, useRef, useState } from 'react';
import type { BatchRow } from '@/components/NewLessonBatchList';
import {
  MIN_EXCERPT_CHARS,
  SUGGEST_LESSON_NAMES_BATCH,
  extractSrtExcerpt,
  isGenericLessonName,
} from '@/lib/lessonName';
import { suggestNamesForExcerpts } from '@/lib/suggestLessonNames';
import { userMessage } from '@/shared/errors/networkError';

interface UseNewLessonNameSuggestOptions {
  onNotify?: (message: string, type: 'success' | 'error' | 'info') => void;
}

export function useNewLessonNameSuggest({ onNotify }: UseNewLessonNameSuggestOptions) {
  const [isSuggestingSingle, setIsSuggestingSingle] = useState(false);
  const [suggestingIds, setSuggestingIds] = useState<ReadonlySet<string>>(() => new Set());
  const singleGenRef = useRef(0);
  const batchGenRef = useRef(0);
  const userEditedSingleRef = useRef(false);
  const userEditedBatchRef = useRef<Set<string>>(new Set());

  const markSingleEdited = useCallback(() => {
    userEditedSingleRef.current = true;
    singleGenRef.current += 1;
  }, []);

  const resetSingleEdited = useCallback(() => {
    userEditedSingleRef.current = false;
    singleGenRef.current += 1;
  }, []);

  const hasUserEditedSingle = useCallback(() => userEditedSingleRef.current, []);

  const markBatchRowEdited = useCallback((mediaName: string) => {
    userEditedBatchRef.current.add(mediaName);
  }, []);

  const resetBatch = useCallback(() => {
    batchGenRef.current += 1;
    userEditedBatchRef.current = new Set();
    setSuggestingIds(new Set());
  }, []);

  const suggestSingle = useCallback(
    async (
      transcriptFile: File,
      currentName: string,
      onSuggested: (name: string) => void,
      opts?: { automatic?: boolean }
    ) => {
      const gen = ++singleGenRef.current;
      let excerpt = '';
      try {
        excerpt = extractSrtExcerpt(await transcriptFile.text());
      } catch {
        if (!opts?.automatic) onNotify?.('Could not read the transcript file.', 'error');
        return;
      }
      if (gen !== singleGenRef.current) return;
      if (excerpt.length < MIN_EXCERPT_CHARS) {
        if (!opts?.automatic) onNotify?.('Transcript is too short to suggest a name.', 'info');
        return;
      }
      setIsSuggestingSingle(true);
      try {
        const [result] = await suggestNamesForExcerpts([
          { id: 'single', excerpt, currentName: currentName.trim() || undefined },
        ]);
        if (gen !== singleGenRef.current) return;
        if (opts?.automatic && userEditedSingleRef.current) return;
        if (result?.name) {
          onSuggested(result.name);
        } else if (!opts?.automatic) {
          onNotify?.(result?.reason ?? 'Could not suggest a name.', 'error');
        }
      } catch (err) {
        if (gen !== singleGenRef.current) return;
        if (!opts?.automatic) {
          onNotify?.(userMessage(err, 'Could not suggest a name.'), 'error');
        }
      } finally {
        if (gen === singleGenRef.current) setIsSuggestingSingle(false);
      }
    },
    [onNotify]
  );

  const suggestBatch = useCallback(
    async (
      rows: readonly BatchRow[],
      opts: { onlyGeneric?: boolean; automatic?: boolean },
      onApply: (updates: ReadonlyMap<string, string>) => void
    ) => {
      const targets = rows.filter(
        (r) =>
          r.transcript !== null &&
          (!opts.onlyGeneric || isGenericLessonName(r.name)) &&
          !(opts.automatic && userEditedBatchRef.current.has(r.media.name))
      );
      if (targets.length === 0) return;

      const gen = ++batchGenRef.current;
      const keyById = new Map<string, string>();
      const prepared: Array<{ id: string; mediaName: string; excerpt: string; currentName: string }> = [];

      const readResults = await Promise.all(
        targets.map(async (row, idx) => {
          try {
            const excerpt = extractSrtExcerpt(await row.transcript!.text());
            return { id: `row_${idx}`, mediaName: row.media.name, excerpt, currentName: row.name };
          } catch {
            return null;
          }
        })
      );
      if (gen !== batchGenRef.current) return;

      for (const item of readResults) {
        if (item && item.excerpt.length >= MIN_EXCERPT_CHARS) {
          keyById.set(item.id, item.mediaName);
          prepared.push(item);
        }
      }
      if (prepared.length === 0) {
        if (!opts.automatic) onNotify?.('Transcripts are too short to suggest names.', 'info');
        return;
      }

      setSuggestingIds(new Set(prepared.map((p) => p.mediaName)));
      try {
        for (let i = 0; i < prepared.length; i += SUGGEST_LESSON_NAMES_BATCH) {
          if (gen !== batchGenRef.current) return;
          const chunk = prepared.slice(i, i + SUGGEST_LESSON_NAMES_BATCH);
          try {
            const results = await suggestNamesForExcerpts(
              chunk.map((c) => ({ id: c.id, excerpt: c.excerpt, currentName: c.currentName }))
            );
            if (gen !== batchGenRef.current) return;
            const updates = new Map<string, string>();
            for (const res of results) {
              const mediaName = keyById.get(res.id);
              if (!mediaName || !res.name) continue;
              if (opts.automatic && userEditedBatchRef.current.has(mediaName)) continue;
              updates.set(mediaName, res.name);
            }
            if (updates.size > 0) onApply(updates);
          } catch (err) {
            if (!opts.automatic) {
              onNotify?.(userMessage(err, 'Could not suggest names.'), 'error');
            }
            const code = (err as { code?: string })?.code ?? '';
            if (code.includes('resource-exhausted')) break;
          } finally {
            if (gen === batchGenRef.current) {
              setSuggestingIds((prev) => {
                const next = new Set(prev);
                for (const c of chunk) next.delete(c.mediaName);
                return next;
              });
            }
          }
        }
      } finally {
        if (gen === batchGenRef.current) setSuggestingIds(new Set());
      }
    },
    [onNotify]
  );

  return {
    isSuggestingSingle,
    suggestingIds,
    isSuggestingBatch: suggestingIds.size > 0,
    markSingleEdited,
    resetSingleEdited,
    hasUserEditedSingle,
    markBatchRowEdited,
    resetBatch,
    suggestSingle,
    suggestBatch,
  };
}
