'use client';

import { useMemo } from 'react';
import { useFolders } from '@/hooks/useFolders';
import type { LessonRow } from '@/lib/lessonRows';
import type { SidebarFolder } from '@/types';

/**
 * Combines Firestore folders with optimistic local overrides, computes display paths
 * ("Parent . Child") for selects, and merges lesson row overrides.
 */
export function useFolderView(lessonsList: LessonRow[]) {
  const {
    folders,
    localOverrides,
    createFolder,
    renameFolder,
    deleteFolder,
    moveFolder,
    reorderFolder,
    moveItem,
    reorderItem,
  } = useFolders();

  const effectiveFolders = useMemo(() => {
    const existingIds = new Set(folders.map((f) => f.id));
    const merged = folders.map((f) => ({ ...f, ...(localOverrides.folders[f.id] ?? {}) }));
    for (const [id, ov] of Object.entries(localOverrides.folders)) {
      if (!existingIds.has(id) && ov.id) {
        merged.push(ov as SidebarFolder);
      }
    }
    return merged;
  }, [folders, localOverrides.folders]);

  const folderLabelById = useMemo(() => {
    const byId = new Map<string, { name: string; parentId: string | null }>();
    for (const f of effectiveFolders) {
      byId.set(f.id, { name: f.name, parentId: f.parentId ?? null });
    }
    const buildPath = (id: string): string => {
      const parts: string[] = [];
      let cur: string | null = id;
      let guard = 0;
      while (cur && guard < 4) {
        guard += 1;
        const node = byId.get(cur);
        if (!node) break;
        parts.push(node.name);
        cur = node.parentId;
      }
      parts.reverse();
      return parts.join(' . ');
    };
    const out = new Map<string, string>();
    for (const id of byId.keys()) out.set(id, buildPath(id));
    return out;
  }, [effectiveFolders]);

  const lessonsListEffective = useMemo(
    () => lessonsList.map((row) => ({ ...row, ...(localOverrides.items[row.id] ?? {}) })),
    [lessonsList, localOverrides.items]
  );

  const folderActions = useMemo(
    () => ({
      createFolder,
      renameFolder,
      deleteFolder,
      moveFolder,
      reorderFolder,
      moveItem,
      reorderItem,
    }),
    [createFolder, renameFolder, deleteFolder, moveFolder, reorderFolder, moveItem, reorderItem]
  );

  return {
    effectiveFolders,
    folderLabelById,
    lessonsListEffective,
    folderActions,
  };
}
