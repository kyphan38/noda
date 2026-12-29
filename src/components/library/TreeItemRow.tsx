'use client';

import React from 'react';
import type { LessonItem } from '@/types';
import type { DragPayload } from '@/lib/folder-tree';
import { computeDropSortKey, type TreeDnd } from '@/hooks/useTreeDnd';
import { LessonCard } from './LessonCard';

interface TreeItemRowProps {
  item: LessonItem;
  siblings: LessonItem[];
  containerId: string | null;
  indentClass?: string;
  enableDnd: boolean;
  dnd: TreeDnd;
  onItemSelect: (item: LessonItem) => void;
  onTrashItem: (id: string) => void;
  onRenameLesson?: (id: string, newName: string) => void;
  onSuggestLessonName?: (id: string) => Promise<string | null>;
  activeMenu: string | null;
  setActiveMenu: (id: string | null) => void;
  onMoveItem: (itemId: string, folderId: string | null, sortKey: number) => void | Promise<void>;
}

export function TreeItemRow({
  item,
  siblings,
  containerId,
  indentClass,
  enableDnd,
  dnd,
  onItemSelect,
  onTrashItem,
  onRenameLesson,
  onSuggestLessonName,
  activeMenu,
  setActiveMenu,
  onMoveItem,
}: TreeItemRowProps) {
  const idx = siblings.findIndex((x) => x.id === item.id);
  const beforeKey = idx > 0 ? siblings[idx - 1]?.sortKey : undefined;
  const afterKey = idx >= 0 ? siblings[idx + 1]?.sortKey : undefined;
  const payload: DragPayload = { entity: 'item', id: item.id, fromFolderId: containerId };

  const card = (
    <LessonCard
      lesson={item}
      onItemSelect={onItemSelect}
      onTrashItem={onTrashItem}
      onRenameLesson={onRenameLesson}
      onSuggestLessonName={onSuggestLessonName}
      activeMenu={activeMenu}
      setActiveMenu={setActiveMenu}
    />
  );

  return (
    <div
      className="relative"
      draggable={enableDnd}
      onDragStart={(e) => {
        if (!enableDnd) return;
        dnd.startDrag(e, payload);
      }}
      onDragOver={(e) => {
        if (!enableDnd) return;
        const p = dnd.getPayload(e);
        if (!p || p.entity !== 'item') return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        dnd.scheduleDragOverUpdate(e.currentTarget as HTMLDivElement, e.clientY, item.id);
      }}
      onDrop={(e) => {
        if (!enableDnd) return;
        const p = dnd.getPayload(e);
        if (!p || p.entity !== 'item') return;
        e.preventDefault();
        dnd.setOverTargetIfChanged(null);
        const r = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
        const nextSortKey = computeDropSortKey(e.clientY, r, beforeKey, item.sortKey, afterKey);
        void onMoveItem(p.id, containerId, nextSortKey);
      }}
      onDragLeave={() => {
        if (!enableDnd) return;
        dnd.setOverTargetIfChanged(null);
      }}
    >
      {enableDnd && dnd.overTarget?.targetId === item.id && (
        <div
          className="absolute left-2 right-2 h-0.5 bg-gray-300 pointer-events-none"
          style={{ top: dnd.overTarget.position === 'before' ? 0 : '100%' }}
        />
      )}
      {indentClass ? <div className={indentClass}>{card}</div> : card}
    </div>
  );
}

interface ShowAllToggleProps {
  total: number;
  expanded: boolean;
  indentClass: string;
  onToggle: () => void;
}

export function ShowAllToggle({ total, expanded, indentClass, onToggle }: ShowAllToggleProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className={`${indentClass} min-h-11 px-2 text-[13px] text-gray-500 hover:text-gray-100`}
    >
      {expanded ? 'Show less' : `Show all (${total})`}
    </button>
  );
}
