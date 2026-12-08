'use client';

import React from 'react';
import type { LessonItem } from '@/types';
import type { DragPayload } from '@/lib/folder-tree';
import { computeDropSortKey, type SidebarTreeDnd } from '@/hooks/useSidebarTreeDnd';
import { LessonCard } from './LessonCard';

interface SidebarTreeItemRowProps {
  item: LessonItem;
  siblings: LessonItem[];
  containerId: string | null;
  indentClass?: string;
  enableDnd: boolean;
  dnd: SidebarTreeDnd;
  selectedItemId?: string;
  onItemSelect: (item: LessonItem) => void;
  onTrashItem: (id: string) => void;
  onRenameLesson?: (id: string, newName: string) => void;
  activeMenu: string | null;
  setActiveMenu: (id: string | null) => void;
  onMoveItem: (itemId: string, folderId: string | null, sortKey: number) => void | Promise<void>;
}

export function SidebarTreeItemRow({
  item,
  siblings,
  containerId,
  indentClass,
  enableDnd,
  dnd,
  selectedItemId,
  onItemSelect,
  onTrashItem,
  onRenameLesson,
  activeMenu,
  setActiveMenu,
  onMoveItem,
}: SidebarTreeItemRowProps) {
  const idx = siblings.findIndex((x) => x.id === item.id);
  const beforeKey = idx > 0 ? siblings[idx - 1]?.sortKey : undefined;
  const afterKey = idx >= 0 ? siblings[idx + 1]?.sortKey : undefined;
  const payload: DragPayload = { entity: 'item', id: item.id, fromFolderId: containerId };

  const card = (
    <LessonCard
      lesson={item}
      selectedItemId={selectedItemId}
      onItemSelect={onItemSelect}
      onTrashItem={onTrashItem}
      onRenameLesson={onRenameLesson}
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
      className={`${indentClass} text-[11px] text-gray-400 hover:text-gray-200 px-2 py-1`}
    >
      {expanded ? 'Show less' : `Show all (${total})`}
    </button>
  );
}
