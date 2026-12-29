'use client';

import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { InlineCreateInput } from '@/components/InlineCreateInput';
import { LessonCardSkeleton } from '@/components/LoadingSkeleton';
import { Button } from '@/components/ui/button';
import { Focus, Heading, PageHead } from '@/components/ui/heading';
import { Menu, MenuItem } from '@/components/ui/menu';
import { Row, RowList, RowText } from '@/components/ui/row';
import type { UseFoldersResult } from '@/hooks/useFolders';
import { useKept } from '@/hooks/useKept';
import { foldersOnPath } from '@/lib/folder-tree';
import {
  filterAndSortLessons,
  isLibraryFiltered,
  type LibraryLengthFilter,
  type LibrarySort,
  type LibraryStatusFilter,
} from '@/lib/libraryFilter';
import { lessonProgressText, lessonRowText } from '@/lib/lessonRows';
import { suggestNamesForLessonIds } from '@/lib/suggestLessonNames';
import { userMessage } from '@/shared/errors/networkError';
import type { ExpandedSections, LessonItem, LessonSummary, SidebarFolder } from '@/types';
import { FolderTree } from './FolderTree';
import { LessonCard } from './LessonCard';
import { LibraryAddMenu } from './LibraryAddMenu';
import { LibraryControls } from './LibraryControls';
import { RenameLessonsModal } from './RenameLessonsModal';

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
  onNotify?: (message: string, type: 'success' | 'error' | 'info') => void;
}

// Where the list was, so closing a lesson comes back to the same place.
let lastScroll = 0;

/** The Listen page: go on with a lesson, or find one in your folders. */
function LibraryViewImpl(p: LibraryViewProps) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<LibraryStatusFilter>('all');
  const [length, setLength] = useState<LibraryLengthFilter>('all');
  const [sort, setSort] = useKept<LibrarySort>('listen.sort', 'name');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [renameModalOpen, setRenameModalOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const onNotify = p.onNotify;
  const handleSuggestLessonName = useCallback(
    async (id: string): Promise<string | null> => {
      try {
        const [result] = await suggestNamesForLessonIds([id]);
        if (result?.name) return result.name;
        onNotify?.(result?.reason ?? 'Could not suggest a name.', 'error');
        return null;
      } catch (err) {
        onNotify?.(userMessage(err, 'Could not suggest a name.'), 'error');
        return null;
      }
    },
    [onNotify]
  );

  const term = search.trim().toLowerCase();
  const query = useMemo(() => ({ search, status, length, sort }), [search, status, length, sort]);
  const filtered = isLibraryFiltered(query);
  const activeLessons = useMemo(() => p.lessons.filter((l) => !l.isTrashed), [p.lessons]);
  const lessons = useMemo(() => activeLessons.map((l): LessonItem => ({ ...l, language: 'en', type: 'lesson' })), [activeLessons]);
  const trashed = useMemo(() => p.lessons.filter((l) => l.isTrashed), [p.lessons]);
  const found = useMemo(() => filterAndSortLessons(lessons, query), [lessons, query]);
  // While searching or filtering, only folders with a hit are shown, and they are open.
  const forcedOpen = useMemo(() => (filtered ? foldersOnPath(found.map((l) => l.folderId), p.folders) : undefined), [filtered, found, p.folders]);
  const shownFolders = useMemo(() => (forcedOpen ? p.folders.filter((f) => forcedOpen.has(f.id)) : p.folders), [forcedOpen, p.folders]);

  const ready = !p.isListLoading;
  useLayoutEffect(() => {
    if (ready && scroller.current) scroller.current.scrollTop = lastScroll;
  }, [ready]);

  // Go on with the last lesson that is not finished, the same one Today offers.
  const next = p.recentLessons.find((l) => lessonProgressText(l) !== 'Done');
  // With only a few lessons this would just repeat the library.
  const recent = lessons.length > p.recentLessons.length ? p.recentLessons.filter((l) => l !== next) : [];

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
      <div className="mx-auto w-full max-w-[38.5rem] px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-10 sm:pb-16 md:pt-12">
        <PageHead title="Listen" action={!empty && <LibraryAddMenu onNewLesson={p.onNewLesson} onNewFolder={() => setCreatingFolder(true)} />} />
        <div className="mt-6 space-y-8">
          {empty && (
            <div className="space-y-4">
              <p className="text-sm text-gray-400">Add an audio or video file with its subtitles.</p>
              <Button onClick={p.onNewLesson} size="main">
                New lesson
              </Button>
            </div>
          )}

          {!term && next && (
            <Focus title={next.name} after={lessonRowText(next)}>
              <Button size="main" onClick={() => p.onSelectLesson(next)}>
                {lessonProgressText(next) === 'Not started' ? 'Start' : 'Continue'}
              </Button>
            </Focus>
          )}
          {!term && <LessonList title="Recent" lessons={recent} onSelect={p.onSelectLesson} />}
          {!term && <LessonList title="Listen again" lessons={p.listenAgainLessons} onSelect={p.onSelectLesson} />}

          {(!empty || p.folders.length > 0) && (
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <Heading>Library</Heading>
                {lessons.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setRenameModalOpen(true)}
                    className="min-h-11 pl-3 text-sm text-gray-500 hover:text-gray-100"
                  >
                    Rename
                  </button>
                )}
              </div>
              {lessons.length > 0 && (
                <>
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search lessons"
                    aria-label="Search lessons"
                    className="h-11 w-full rounded-lg border border-gray-800 bg-transparent px-3 text-[15px] text-gray-100 outline-none placeholder:text-gray-500 focus:border-gray-500"
                  />
                  <LibraryControls
                    status={status}
                    length={length}
                    sort={sort}
                    shownCount={found.length}
                    totalCount={lessons.length}
                    onStatusChange={setStatus}
                    onLengthChange={setLength}
                    onSortChange={setSort}
                    onClearFilters={() => {
                      setStatus('all');
                      setLength('all');
                    }}
                  />
                </>
              )}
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
              ) : filtered && found.length === 0 ? (
                <p className="text-sm text-gray-400">No matching lessons.</p>
              ) : sort === 'name' ? (
                <FolderTree
                  items={found}
                  folders={shownFolders}
                  expandedSections={p.expandedSections}
                  forcedExpandedFolderIds={forcedOpen}
                  disableCaps={filtered}
                  onToggleSection={p.onToggleSection}
                  onItemSelect={p.onSelectLesson}
                  onTrashItem={p.onTrashItem}
                  onRenameLesson={p.onRenameLesson}
                  onSuggestLessonName={handleSuggestLessonName}
                  activeMenu={activeMenu}
                  setActiveMenu={setActiveMenu}
                  enableDnd={!p.isMobile}
                  onCreateFolder={({ name, parentId }) => createFolder({ name, kind: 'audio', language: 'en', parentId })}
                  onRenameFolder={renameFolder}
                  onDeleteFolder={deleteFolder}
                  onMoveItem={moveItem}
                  onMoveFolder={moveFolder}
                />
              ) : (
                <div className="-mx-2 border-t border-gray-800">
                  {found.map((lesson) => (
                    <LessonCard
                      key={lesson.id}
                      lesson={lesson}
                      onItemSelect={p.onSelectLesson}
                      onTrashItem={p.onTrashItem}
                      onRenameLesson={p.onRenameLesson}
                      onSuggestLessonName={handleSuggestLessonName}
                      activeMenu={activeMenu}
                      setActiveMenu={setActiveMenu}
                    />
                  ))}
                </div>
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

      {renameModalOpen && (
        <RenameLessonsModal
          lessons={activeLessons}
          onRenameLesson={p.onRenameLesson}
          onNotify={p.onNotify}
          onClose={() => setRenameModalOpen(false)}
        />
      )}
    </div>
  );
}

export const LibraryView = memo(LibraryViewImpl);

function LessonList({ title, lessons, onSelect }: { title: string; lessons: LessonItem[]; onSelect: (lesson: LessonItem) => void }) {
  if (lessons.length === 0) return null;
  return (
    <section className="space-y-2">
      <Heading>{title}</Heading>
      <RowList>
        {lessons.map((lesson) => (
          <li key={lesson.id}>
            <Row onClick={() => onSelect(lesson)}>
              <RowText name={lesson.name} sub={lessonRowText(lesson)} />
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
        <button type="button" aria-expanded={p.open} onClick={() => p.onToggle(!p.open)} className="min-h-11 pr-3 text-sm text-gray-500 hover:text-gray-100">
          Trash ({p.items.length})
        </button>
        {p.open && (
          <button type="button" onClick={p.onDeleteAll} title="Delete everything in Trash for good" className="min-h-11 pl-3 text-sm text-gray-500 hover:text-gray-100">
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
    <li className="flex min-h-[52px] items-center gap-3 px-2">
      <RowText name={item.name} sub={item.trashedAt != null && new Date(item.trashedAt).toLocaleDateString()} />
      <button
        ref={button}
        type="button"
        aria-label="Trashed item actions"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="min-h-11 pl-3 text-[13px] text-gray-500 hover:text-gray-100"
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
