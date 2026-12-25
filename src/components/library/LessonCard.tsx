import React, { useState, useRef, useEffect } from 'react';
import { LessonItem } from '@/types';
import { Menu, MenuItem } from '@/components/ui/menu';
import { LessonProgressBars } from '@/components/LessonProgressBars';

interface LessonCardProps {
  lesson: LessonItem;
  onItemSelect: (item: LessonItem) => void;
  onTrashItem: (id: string) => void;
  onRenameLesson?: (id: string, newName: string) => void;
  activeMenu: string | null;
  setActiveMenu: (id: string | null) => void;
}

export function LessonCard({
  lesson,
  onItemSelect,
  onTrashItem,
  onRenameLesson,
  activeMenu,
  setActiveMenu,
}: LessonCardProps) {
  const [isRenaming, setIsRenaming] = useState(false);
  const [editName, setEditName] = useState(lesson.name);
  const inputRef = useRef<HTMLInputElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isRenaming && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isRenaming]);

  useEffect(() => {
    setEditName(lesson.name);
  }, [lesson.name]);

  const mainMenuOpen = activeMenu === lesson.id;

  const handleRenameSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (editName.trim() && editName !== lesson.name && onRenameLesson) {
      onRenameLesson(lesson.id, editName.trim());
    } else {
      setEditName(lesson.name);
    }
    setIsRenaming(false);
  };

  return (
    <div
      data-lesson-item={lesson.id}
      onClick={() => {
        if (!isRenaming) onItemSelect(lesson);
      }}
      className="lesson-card group relative cursor-pointer rounded-lg hover:bg-gray-800/60"
    >
      <div className="flex items-center min-w-0 gap-3 px-2 py-2.5">
        {isRenaming ? (
          <form
            onSubmit={handleRenameSubmit}
            className="flex-1 min-w-0 flex items-center"
            onClick={e => e.stopPropagation()}
          >
            <input
              ref={inputRef}
              type="text"
              value={editName}
              onChange={e => setEditName(e.target.value)}
              className="w-full min-w-0 bg-gray-950 border border-gray-500 text-white text-sm rounded px-1.5 py-0.5 outline-none"
              onBlur={() => handleRenameSubmit()}
              onKeyDown={e => {
                if (e.key === 'Escape') {
                  setEditName(lesson.name);
                  setIsRenaming(false);
                }
              }}
            />
          </form>
        ) : (
          <>
            <h4
              className="min-w-0 flex-1 truncate text-sm text-gray-100"
              title={lesson.name}
            >
              {lesson.name}
              {!lesson.hasMedia && <span className="ml-2 text-xs text-gray-500">file missing</span>}
            </h4>
            <LessonProgressBars
              dictation={lesson.dictationProgress}
              shadowing={lesson.shadowingProgress}
            />
            <div className="relative shrink-0">
              <button
                ref={menuBtnRef}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveMenu(activeMenu === lesson.id ? null : lesson.id);
                }}
                className={`-my-1 shrink-0 py-2 pl-2 text-xs transition-colors ${
                  mainMenuOpen
                    ? 'text-gray-100'
                    : 'text-gray-500 hover:text-gray-100 max-md:opacity-100 md:opacity-0 md:pointer-coarse:opacity-100 md:group-hover:opacity-100 md:focus-visible:opacity-100'
                }`}
                aria-label="Lesson actions"
              >
                More
              </button>

              <Menu
                menuId={`lesson-card-menu-${lesson.id}`}
                open={mainMenuOpen}
                anchorRef={menuBtnRef}
                onClose={() => setActiveMenu(null)}
              >
                <MenuItem
                  onClick={() => {
                    setIsRenaming(true);
                    setActiveMenu(null);
                  }}
                >
                  Rename
                </MenuItem>
                <MenuItem
                  strong
                  onClick={() => {
                    setActiveMenu(null);
                    onTrashItem(lesson.id);
                  }}
                >
                  Delete
                </MenuItem>
              </Menu>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
