'use client';

import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { InlineCreateInput } from '@/components/InlineCreateInput';
import { LessonProgressBars } from '@/components/LessonProgressBars';
import { LessonCardSkeleton } from '@/components/LoadingSkeleton';
import { Button } from '@/components/ui/button';
import { Menu, MenuItem } from '@/components/ui/menu';
import { Row, RowList } from '@/components/ui/row';
import type { UseFoldersResult } from '@/hooks/useFolders';
import { foldersOnPath } from '@/lib/folder-tree';
import type { ExpandedSections, LessonItem, LessonSummary, SidebarFolder } from '@/types';
import { FolderTree } from './FolderTree';
import { LibraryAddMenu } from './LibraryAddMenu';

export interface LibraryViewProps {
  lessons: LessonSummary[];
  folders: SidebarFolder[];
  folderActions: Pick<UseFoldersResult, 'createFolder' | 'renameFolder' | 'deleteFolder' | 'moveFolder' | 'moveItem'>;
  isListLoading: boolean;
  isMobile: boolean;
  /** Most recently opened lessons first. */
  recentLessons: LessonItem[];
  /** Worked on, then left for a week (N9), longest left first. */
  listenAgainLessons: LessonItem[];
  expandedSections: ExpandedSections;
  onToggleSection: (section: string, expanded: boolean) => void;
  onSelectLesson: (lesson: LessonItem) => void;
  onNewLesson: () => void;
  onRenameLesson: (id: string, name: string) => void;
  onTrashItem: (id: string) => void;
  onRestoreItem: (id: string) => void;
  onDeleteForever: (id: string) => void;
  onDeleteForeverMany: (ids: string[]) => void;
}

const heading = 'text-xs font-semibold uppercase tracking-wider text-gray-500';

// Where the list was, so closing a lesson comes back to the same place.
let lastScroll = 0;

/** The Listen page: go on with a lesson, or find one in your folders. */
function LibraryViewImpl(p: LibraryViewProps) {
  const [search, setSearch] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const term = search.trim().toLowerCase();
  const lessons = useMemo(() => p.lessons.filter((l) => !l.isTrashed).map((l): LessonItem => ({ ...l, language: 'en', type: 'lesson' })), [p.lessons]);
  const trashed = useMemo(() => p.lessons.filter((l) => l.isTrashed), [p.lessons]);
  const found = useMemo(() => (term ? lessons.filter((l) => l.name.toLowerCase().includes(term)) : lessons), [lessons, term]);
  // While searching, only folders with a hit are shown, and they are open.
  const forcedOpen = useMemo(() => (term ? foldersOnPath(found.map((l) => l.folderId), p.folders) : undefined), [term, found, p.folders]);
  const shownFolders = useMemo(() => (forcedOpen ? p.folders.filter((f) => forcedOpen.has(f.id)) : p.folders), [forcedOpen, p.folders]);

  const ready = !p.isListLoading;
  useLayoutEffect(() => {
    if (ready && scroller.current) scroller.current.scrollTop = lastScroll;
  }, [ready]);

  const empty = ready && lessons.length === 0;
  const { createFolder, renameFolder, deleteFolder, moveFolder, moveItem } = p.folderActions;

  return (
    <div
      ref={scroller}
      onScroll={(e) => {
        lastScroll = e.currentTarget.scrollTop;
      }}
      className="flex-1 overflow-y-auto overflow-x-hidden overscroll-x-none"
    >
      <div className="mx-auto w-full max-w-[38rem] space-y-8 px-1 pt-[max(1.75rem,calc(env(safe-area-inset-top)-0.75rem))] pb-10 sm:pb-16 md:px-4 md:pt-12">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h1 className="text-2xl font-semibold text-gray-100">Listen</h1>
            {!empty && <LibraryAddMenu onNewLesson={p.onNewLesson} onNewFolder={() => setCreatingFolder(true)} />}
          </div>
          {lessons.length > 0 && (
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search lessons"
              aria-label="Search lessons"
              className="h-10 w-full rounded-lg border border-gray-800 bg-transparent px-3 text-sm text-gray-100 outline-none placeholder:text-gray-500 focus:border-gray-500"
            />
          )}
        </div>

        {empty && (
          <div className="space-y-4">
            <p className="text-sm text-gray-400">Add an audio or video file with its subtitles.</p>
            <Button onClick={p.onNewLesson} size="lg">
              New lesson
            </Button>
          </div>
        )}

        {/* With only a few lessons this would just repeat the library. */}
        {!term && lessons.length > p.recentLessons.length && <LessonList title="Continue" lessons={p.recentLessons} onSelect={p.onSelectLesson} />}
        {!term && <LessonList title="Listen again" lessons={p.listenAgainLessons} onSelect={p.onSelectLesson} />}

        {(!empty || p.folders.length > 0) && (
          <section className="space-y-2">
            <h2 className={heading}>Library</h2>
            {creatingFolder && (
              <InlineCreateInput
                placeholder="New folder…"
                onCommit={(name) => createFolder({ name, kind: 'audio', language: 'en', parentId: null })}
                onCancel={() => setCreatingFolder(false)}
              />
            )}
            {p.isListLoading ? (
              <div className="space-y-2">
                <LessonCardSkeleton />
                <LessonCardSkeleton />
                <LessonCardSkeleton />
              </div>
            ) : term && found.length === 0 ? (
              <p className="text-sm text-gray-400">No lesson with that name.</p>
            ) : (
              <FolderTree
                items={found}
                folders={shownFolders}
                expandedSections={p.expandedSections}
                forcedExpandedFolderIds={forcedOpen}
                disableCaps={!!term}
                onToggleSection={p.onToggleSection}
                onItemSelect={p.onSelectLesson}
                onTrashItem={p.onTrashItem}
                onRenameLesson={p.onRenameLesson}
                activeMenu={activeMenu}
                setActiveMenu={setActiveMenu}
                enableDnd={!p.isMobile}
                onCreateFolder={({ name, parentId }) => createFolder({ name, kind: 'audio', language: 'en', parentId })}
                onRenameFolder={renameFolder}
                onDeleteFolder={deleteFolder}
                onMoveItem={moveItem}
                onMoveFolder={moveFolder}
              />
            )}
          </section>
        )}

        {!term && trashed.length > 0 && (
          <Trash
            items={trashed}
            open={p.expandedSections.trash ?? false}
            onToggle={(open) => p.onToggleSection('trash', open)}
            onRestore={p.onRestoreItem}
            onDelete={p.onDeleteForever}
            onDeleteAll={() => p.onDeleteForeverMany(trashed.map((t) => t.id))}
          />
        )}
      </div>
    </div>
  );
}

export const LibraryView = memo(LibraryViewImpl);

function LessonList({ title, lessons, onSelect }: { title: string; lessons: LessonItem[]; onSelect: (lesson: LessonItem) => void }) {
  if (lessons.length === 0) return null;
  return (
    <section className="space-y-2">
      <h2 className={heading}>{title}</h2>
      <RowList>
        {lessons.map((lesson) => (
          <li key={lesson.id}>
            <Row onClick={() => onSelect(lesson)}>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-gray-100">{lesson.name}</span>
                <span className="block text-xs text-gray-500 tabular-nums">
                  Dictation {lesson.dictationProgress}% · Shadowing {lesson.shadowingProgress}%
                </span>
              </span>
              <LessonProgressBars dictation={lesson.dictationProgress} shadowing={lesson.shadowingProgress} />
            </Row>
          </li>
        ))}
      </RowList>
    </section>
  );
}

function Trash(p: {
  items: LessonSummary[];
  open: boolean;
  onToggle: (open: boolean) => void;
  onRestore: (id: string) => void;
  onDelete: (id: string) => void;
  onDeleteAll: () => void;
}) {
  return (
    <section>
      <div className="flex items-center justify-between">
        <button type="button" aria-expanded={p.open} onClick={() => p.onToggle(!p.open)} className="py-2 pr-2 text-sm text-gray-500 hover:text-gray-100">
          Trash ({p.items.length})
        </button>
        {p.open && (
          <button type="button" onClick={p.onDeleteAll} title="Delete everything in Trash for good" className="py-2 text-sm text-gray-500 hover:text-gray-100">
            Remove all
          </button>
        )}
      </div>
      {p.open && (
        <RowList className="mt-1">
          {p.items.map((l) => (
            <TrashRow key={l.id} item={l} onRestore={p.onRestore} onDelete={p.onDelete} />
          ))}
        </RowList>
      )}
    </section>
  );
}

function TrashRow({ item, onRestore, onDelete }: { item: LessonSummary; onRestore: (id: string) => void; onDelete: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  return (
    <li className="flex items-center gap-3 px-2 py-2.5">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm text-gray-300">{item.name}</span>
        {item.trashedAt != null && <span className="block text-xs text-gray-500">{new Date(item.trashedAt).toLocaleDateString()}</span>}
      </span>
      <button
        ref={button}
        type="button"
        aria-label="Trashed item actions"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="-my-1 py-2 pl-2 text-xs text-gray-500 hover:text-gray-100"
      >
        More
      </button>
      <Menu open={open} anchorRef={button} onClose={close}>
        <MenuItem
          onClick={() => {
            close();
            onRestore(item.id);
          }}
        >
          Restore
        </MenuItem>
        <MenuItem
          strong
          onClick={() => {
            close();
            onDelete(item.id);
          }}
        >
          Delete
        </MenuItem>
      </Menu>
    </li>
  );
}
