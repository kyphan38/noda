'use client';

import React, { useCallback, useMemo, useState } from 'react';
import type { LessonItem, SidebarFolder } from '@/types';
import {
  childrenByParent,
  computeMidSortKey,
  groupItemsByFolder,
  indexFolders,
  subtreeCounts,
  topLevelFolders,
  wouldCreateCycle as wouldCreateCycleIn,
} from '@/lib/folder-tree';
import { useSidebarTreeDnd } from '@/hooks/useSidebarTreeDnd';
import { ShowAllToggle, SidebarTreeItemRow } from './SidebarTreeItemRow';
import { SidebarFolderBranch } from './SidebarFolderBranch';

const MAX_VISIBLE_PER_CONTAINER = 10;

function SidebarFolderTreeImpl({
  items,
  folders,
  selectedItemId,
  expandedSections,
  forcedExpandedFolderIds,
  disableCaps = false,
  onToggleSection,
  onItemSelect,
  onTrashItem,
  onRenameLesson,
  activeMenu,
  setActiveMenu,
  enableDnd = false,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onMoveItem,
  onMoveFolder,
}: {
  items: LessonItem[];
  folders: SidebarFolder[];
  selectedItemId?: string;
  expandedSections: Record<string, boolean>;
  forcedExpandedFolderIds?: Set<string>;
  disableCaps?: boolean;
  onToggleSection: (section: string, expanded: boolean) => void;
  onItemSelect: (item: LessonItem) => void;
  onTrashItem: (id: string) => void;
  onRenameLesson?: (id: string, newName: string) => void;
  activeMenu: string | null;
  setActiveMenu: (id: string | null) => void;
  enableDnd?: boolean;
  onCreateFolder: (params: { name: string; parentId: string | null }) => void | Promise<void>;
  onRenameFolder: (id: string, name: string) => void | Promise<void>;
  onDeleteFolder: (id: string) => void | Promise<void>;
  onMoveItem: (itemId: string, folderId: string | null, sortKey: number) => void | Promise<void>;
  onMoveFolder: (folderId: string, parentId: string | null, sortKey: number) => void | Promise<void>;
}) {
  const dnd = useSidebarTreeDnd();
  const [expandedContainers, setExpandedContainers] = useState<Set<string>>(() => new Set());
  const [creatingSubfolderFor, setCreatingSubfolderFor] = useState<string | null>(null);

  const toggleContainer = useCallback((key: string) => {
    setExpandedContainers((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const foldersById = useMemo(() => indexFolders(folders), [folders]);
  const childrenOf = useMemo(() => childrenByParent(folders), [folders]);
  const topFolders = useMemo(() => topLevelFolders(folders), [folders]);
  const itemsByFolderId = useMemo(() => groupItemsByFolder(items, foldersById), [items, foldersById]);
  const wouldCreateCycle = useCallback(
    (folderId: string, newParentId: string | null): boolean =>
      wouldCreateCycleIn(folderId, newParentId, foldersById),
    [foldersById]
  );
  const subtreeCountByFolderId = useMemo(
    () => subtreeCounts(folders, itemsByFolderId, childrenOf),
    [folders, itemsByFolderId, childrenOf]
  );

  const rootItems = itemsByFolderId.get(null) ?? [];
  const showAllKeyRoot = 'root';
  const rootShowAll = expandedContainers.has(showAllKeyRoot);
  const rootRender = disableCaps || rootShowAll ? rootItems : rootItems.slice(0, MAX_VISIBLE_PER_CONTAINER);

  return (
    <div className="space-y-1">
      {/* Root items pinned above folders */}
      <div
        onDragOver={(e) => {
          if (!enableDnd) return;
          const p = dnd.getPayload(e);
          if (!p || p.entity !== 'item') return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
        }}
        onDrop={(e) => {
          if (!enableDnd) return;
          const p = dnd.getPayload(e);
          if (!p || p.entity !== 'item') return;
          e.preventDefault();
          const list = itemsByFolderId.get(null) ?? [];
          const after = list[0]?.sortKey;
          const nextSortKey = computeMidSortKey(undefined, typeof after === 'number' ? after : undefined);
          void onMoveItem(p.id, null, nextSortKey);
        }}
      >
        {rootRender.map((it) => (
          <SidebarTreeItemRow
            key={it.id}
            item={it}
            siblings={rootItems}
            containerId={null}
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
        ))}
      </div>

      {!disableCaps && rootItems.length > MAX_VISIBLE_PER_CONTAINER && (
        <ShowAllToggle
          total={rootItems.length}
          expanded={rootShowAll}
          indentClass="ml-2"
          onToggle={() => toggleContainer(showAllKeyRoot)}
        />
      )}

      {/* Folder rows */}
      {topFolders.map((f) => (
        <SidebarFolderBranch
          key={f.id}
          folder={f}
          depth={0}
          parentFolderId={null}
          siblings={topFolders}
          childrenOf={childrenOf}
          itemsByFolderId={itemsByFolderId}
          subtreeCountByFolderId={subtreeCountByFolderId}
          expandedSections={expandedSections}
          forcedExpandedFolderIds={forcedExpandedFolderIds}
          expandedContainers={expandedContainers}
          onToggleContainer={toggleContainer}
          creatingSubfolderFor={creatingSubfolderFor}
          setCreatingSubfolderFor={setCreatingSubfolderFor}
          disableCaps={disableCaps}
          enableDnd={enableDnd}
          dnd={dnd}
          wouldCreateCycle={wouldCreateCycle}
          selectedItemId={selectedItemId}
          onToggleSection={onToggleSection}
          onItemSelect={onItemSelect}
          onTrashItem={onTrashItem}
          onRenameLesson={onRenameLesson}
          activeMenu={activeMenu}
          setActiveMenu={setActiveMenu}
          onCreateFolder={onCreateFolder}
          onRenameFolder={onRenameFolder}
          onDeleteFolder={onDeleteFolder}
          onMoveItem={onMoveItem}
          onMoveFolder={onMoveFolder}
        />
      ))}
    </div>
  );
}

export const SidebarFolderTree = React.memo(SidebarFolderTreeImpl);
