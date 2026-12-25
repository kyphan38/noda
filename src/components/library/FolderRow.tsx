'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { SidebarFolder } from '@/types';
import { Menu, MenuItem } from '@/components/ui/menu';

export function FolderRow({
  folder,
  depth,
  isExpanded,
  badgeCount,
  onToggleExpanded,
  onRename,
  onDelete,
  onCreateSubfolder,
  folderDrag,
  activeMenu,
  setActiveMenu,
}: {
  folder: SidebarFolder;
  depth: number;
  isExpanded: boolean;
  badgeCount: number;
  onToggleExpanded: (next: boolean) => void;
  onRename: (name: string) => void | Promise<void>;
  onDelete: () => void | Promise<void>;
  onCreateSubfolder?: () => void | Promise<void>;
  /** HTML5 drag only starts reliably from this handle (buttons/links block drag on parents). */
  folderDrag?: {
    enabled: boolean;
    onDragStart: (e: React.DragEvent) => void;
    onDragEnd?: () => void;
  };
  activeMenu: string | null;
  setActiveMenu: (id: string | null) => void;
}) {
  const [isRenaming, setIsRenaming] = useState(false);
  const [draft, setDraft] = useState(folder.name);
  const inputRef = useRef<HTMLInputElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setDraft(folder.name);
  }, [folder.name]);

  useEffect(() => {
    if (isRenaming) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isRenaming]);

  const menuKey = useMemo(() => `folder-menu-${folder.id}`, [folder.id]);
  const menuOpen = activeMenu === menuKey;
  const indent = depth === 0 ? '' : depth === 1 ? 'ml-4' : 'ml-8';

  return (
    <div className={`${indent} group relative rounded-md`}>
      <div
        className="flex min-w-0 items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-gray-800/60"
        draggable={folderDrag?.enabled ?? false}
        onDragStart={(e) => {
          if (!folderDrag?.enabled) return;
          const t = e.target as HTMLElement | null;
          if (t?.closest('[data-noda-no-drag="true"]')) {
            e.preventDefault();
            return;
          }
          folderDrag.onDragStart(e);
        }}
        onDragEnd={() => {
          if (!folderDrag?.enabled) return;
          folderDrag.onDragEnd?.();
        }}
      >
        {isRenaming ? (
          <form
            className="flex-1 min-w-0"
            onSubmit={(e) => {
              e.preventDefault();
              const next = draft.trim();
              setIsRenaming(false);
              if (next && next !== folder.name) void onRename(next);
              else setDraft(folder.name);
            }}
          >
            <input
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => {
                const next = draft.trim();
                setIsRenaming(false);
                if (next && next !== folder.name) void onRename(next);
                else setDraft(folder.name);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setDraft(folder.name);
                  setIsRenaming(false);
                }
              }}
              className="w-full min-w-0 bg-gray-950 border border-gray-700 text-gray-100 text-sm rounded px-1.5 py-0.5 outline-none focus:border-gray-500"
            />
          </form>
        ) : (
          <button
            type="button"
            title={folder.name}
            aria-expanded={isExpanded}
            onClick={() => onToggleExpanded(!isExpanded)}
            className="-my-2.5 flex min-w-0 flex-1 items-baseline gap-3 py-2.5 text-left"
          >
            <span className="min-w-0 truncate text-sm font-medium text-gray-100">{folder.name}</span>
            <span className="shrink-0 text-xs text-gray-500 tabular-nums">
              {badgeCount} {badgeCount === 1 ? 'lesson' : 'lessons'}
            </span>
          </button>
        )}

        <button
          ref={menuBtnRef}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setActiveMenu(menuOpen ? null : menuKey);
          }}
          className={`-my-1 shrink-0 py-2 pl-2 text-xs transition-colors ${
            menuOpen
              ? 'text-gray-100'
              : 'text-gray-500 opacity-0 max-md:opacity-100 pointer-coarse:opacity-100 group-hover:opacity-100 hover:text-gray-100 focus-visible:opacity-100'
          }`}
          aria-label="Folder actions"
          data-noda-no-drag="true"
        >
          More
        </button>

        <Menu
          menuId={menuKey}
          open={menuOpen}
          anchorRef={menuBtnRef}
          onClose={() => setActiveMenu(null)}
        >
          <MenuItem
            onClick={() => {
              setActiveMenu(null);
              setIsRenaming(true);
            }}
          >
            Rename
          </MenuItem>
          {depth < 2 && onCreateSubfolder && (
            <MenuItem
              onClick={() => {
                setActiveMenu(null);
                void onCreateSubfolder();
              }}
            >
              New subfolder
            </MenuItem>
          )}
          <MenuItem
            strong
            onClick={() => {
              setActiveMenu(null);
              void onDelete();
            }}
          >
            Delete
          </MenuItem>
        </Menu>
      </div>
    </div>
  );
}

