'use client';

import React from 'react';
import type { LessonItem, SidebarFolder } from '@/types';
import { computeMidSortKey, type DragPayload } from '@/lib/folder-tree';
import { computeDropSortKey, type SidebarTreeDnd } from '@/hooks/useSidebarTreeDnd';
import { SidebarFolderRow } from './SidebarFolderRow';
import { LessonCard } from './LessonCard';
import { InlineCreateInput } from './InlineCreateInput';
import { ShowAllToggle, SidebarTreeItemRow } from './SidebarTreeItemRow';

const MAX_VISIBLE_PER_CONTAINER = 10;

const DEPTH_STYLE = {
  0: { itemIndent: 'ml-4', toggleIndent: 'ml-6', keyPrefix: 'folder', itemDnd: true },
  1: { itemIndent: 'ml-10', toggleIndent: 'ml-10', keyPrefix: 'subfolder', itemDnd: true },
  2: { itemIndent: 'ml-16', toggleIndent: 'ml-14', keyPrefix: 'subsubfolder', itemDnd: false },
} as const;

export interface SidebarFolderBranchProps {
  folder: SidebarFolder;
  depth: 0 | 1 | 2;
  parentFolderId: string | null;
  siblings: SidebarFolder[];
  childrenOf: Map<string | null, SidebarFolder[]>;
  itemsByFolderId: Map<string | null, LessonItem[]>;
  subtreeCountByFolderId: Map<string, number>;
  expandedSections: Record<string, boolean>;
  forcedExpandedFolderIds?: Set<string>;
  expandedContainers: Set<string>;
  onToggleContainer: (key: string) => void;
  creatingSubfolderFor: string | null;
  setCreatingSubfolderFor: (id: string | null) => void;
  disableCaps: boolean;
  enableDnd: boolean;
  dnd: SidebarTreeDnd;
  wouldCreateCycle: (folderId: string, newParentId: string | null) => boolean;
  selectedItemId?: string;
  onToggleSection: (section: string, expanded: boolean) => void;
  onItemSelect: (item: LessonItem) => void;
  onTrashItem: (id: string) => void;
  onRenameLesson?: (id: string, newName: string) => void;
  activeMenu: string | null;
  setActiveMenu: (id: string | null) => void;
  onCreateFolder: (params: { name: string; parentId: string | null }) => void | Promise<void>;
  onRenameFolder: (id: string, name: string) => void | Promise<void>;
  onDeleteFolder: (id: string) => void | Promise<void>;
  onMoveItem: (itemId: string, folderId: string | null, sortKey: number) => void | Promise<void>;
  onMoveFolder: (folderId: string, parentId: string | null, sortKey: number) => void | Promise<void>;
}

export function SidebarFolderBranch(props: SidebarFolderBranchProps) {
  const {
    folder,
    depth,
    parentFolderId,
    siblings,
    childrenOf,
    itemsByFolderId,
    subtreeCountByFolderId,
    expandedSections,
    forcedExpandedFolderIds,
    expandedContainers,
    onToggleContainer,
    creatingSubfolderFor,
    setCreatingSubfolderFor,
    disableCaps,
    enableDnd,
    dnd,
    wouldCreateCycle,
    selectedItemId,
    onToggleSection,
    onItemSelect,
    onTrashItem,
    onRenameLesson,
    activeMenu,
    setActiveMenu,
    onCreateFolder,
    onRenameFolder,
    onDeleteFolder,
    onMoveItem,
    onMoveFolder,
  } = props;

  const style = DEPTH_STYLE[depth];
  const sectionKey = `folder:${folder.id}`;
  const forced = forcedExpandedFolderIds?.has(folder.id) ?? false;
  const expanded = forced || (expandedSections[sectionKey] ?? false);
  const badge = subtreeCountByFolderId.get(folder.id) ?? 0;
  const childFolders = depth < 2 ? (childrenOf.get(folder.id) ?? []) : [];
  const directItems = itemsByFolderId.get(folder.id) ?? [];

  const containerKey = `${style.keyPrefix}:${folder.id}:items`;
  const showAll = expandedContainers.has(containerKey);
  const renderItems = disableCaps || showAll ? directItems : directItems.slice(0, MAX_VISIBLE_PER_CONTAINER);

  return (
    <div className="space-y-1">
      <div
        className="relative"
        onDragOver={(e) => {
          if (!enableDnd) return;
          const p = dnd.getPayload(e);
          if (!p) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          if (p.entity !== 'folder') return;
          dnd.scheduleDragOverUpdate(e.currentTarget as HTMLDivElement, e.clientY, folder.id);
        }}
        onDrop={(e) => {
          if (!enableDnd) return;
          const p = dnd.getPayload(e);
          if (!p) return;
          e.preventDefault();
          dnd.setOverTargetIfChanged(null);

          if (p.entity === 'item') {
            const list = itemsByFolderId.get(folder.id) ?? [];
            const last = list[list.length - 1]?.sortKey;
            const nextSortKey = computeMidSortKey(typeof last === 'number' ? last : undefined, undefined);
            void onMoveItem(p.id, folder.id, nextSortKey);
            return;
          }

          if (p.entity === 'folder' && p.id !== folder.id) {
            if (wouldCreateCycle(p.id, parentFolderId)) return;
            const targetIdx = siblings.findIndex((x) => x.id === folder.id);
            const beforeKey = targetIdx > 0 ? siblings[targetIdx - 1]?.sortKey : undefined;
            const afterKey = targetIdx >= 0 ? siblings[targetIdx + 1]?.sortKey : undefined;
            const r = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
            const nextSortKey = computeDropSortKey(e.clientY, r, beforeKey, folder.sortKey, afterKey);
            void onMoveFolder(p.id, parentFolderId, nextSortKey);
          }
        }}
        onDragLeave={() => {
          if (!enableDnd) return;
          dnd.setOverTargetIfChanged(null);
        }}
      >
        {enableDnd && dnd.overTarget?.targetId === folder.id && dnd.dragRef.current?.entity === 'folder' && (
          <div
            className="absolute left-2 right-2 h-0.5 bg-gray-300 pointer-events-none"
            style={{ top: dnd.overTarget.position === 'before' ? 0 : '100%' }}
          />
        )}
        <SidebarFolderRow
          folder={folder}
          depth={depth}
          isExpanded={expanded}
          badgeCount={badge}
          onToggleExpanded={(next) => onToggleSection(sectionKey, next)}
          onRename={(name) => onRenameFolder(folder.id, name)}
          onDelete={() => onDeleteFolder(folder.id)}
          onCreateSubfolder={depth === 0 ? () => setCreatingSubfolderFor(folder.id) : undefined}
          folderDrag={
            enableDnd
              ? {
                  enabled: true,
                  onDragStart: (e) => {
                    const payload: DragPayload = {
                      entity: 'folder',
                      id: folder.id,
                      fromParentId: parentFolderId,
                    };
                    dnd.startDrag(e, payload);
                  },
                }
              : undefined
          }
          activeMenu={activeMenu}
          setActiveMenu={setActiveMenu}
        />
      </div>

      {depth === 0 && creatingSubfolderFor === folder.id && (
        <div className="ml-6 px-2 py-1">
          <InlineCreateInput
            placeholder="New subfolder…"
            onCommit={(name) => onCreateFolder({ name, parentId: folder.id })}
            onCancel={() => setCreatingSubfolderFor(null)}
          />
        </div>
      )}

      {expanded && (
        <div className="space-y-1">
          {style.itemDnd
            ? renderItems.map((it) => (
                <SidebarTreeItemRow
                  key={it.id}
                  item={it}
                  siblings={directItems}
                  containerId={folder.id}
                  indentClass={style.itemIndent}
                  enableDnd={enableDnd}
                  dnd={dnd}
                  selectedItemId={selectedItemId}
                  onItemSelect={onItemSelect}
                  onTrashItem={onTrashItem}
                  onRenameLesson={onRenameLesson}
                  activeMenu={activeMenu}
                  setActiveMenu={setActiveMenu}
                  onMoveItem={onMoveItem}
                />
              ))
            : renderItems.map((it) => (
                <div key={it.id} className={style.itemIndent}>
                  <LessonCard
                    lesson={it}
                    selectedItemId={selectedItemId}
                    onItemSelect={onItemSelect}
                    onTrashItem={onTrashItem}
                    onRenameLesson={onRenameLesson}
                    activeMenu={activeMenu}
                    setActiveMenu={setActiveMenu}
                  />
                </div>
              ))}

          {!disableCaps && directItems.length > MAX_VISIBLE_PER_CONTAINER && (
            <ShowAllToggle
              total={directItems.length}
              expanded={showAll}
              indentClass={style.toggleIndent}
              onToggle={() => onToggleContainer(containerKey)}
            />
          )}

          {depth < 2 &&
            childFolders.map((child) => (
              <SidebarFolderBranch
                key={child.id}
                {...props}
                folder={child}
                depth={(depth + 1) as 1 | 2}
                parentFolderId={folder.id}
                siblings={childFolders}
              />
            ))}
        </div>
      )}
    </div>
  );
}
