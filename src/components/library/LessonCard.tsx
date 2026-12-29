import React, { useState, useRef, useEffect } from 'react';
import { LessonItem } from '@/types';
import { Menu, MenuItem } from '@/components/ui/menu';
import { RowText } from '@/components/ui/row';
import { lessonRowText } from '@/lib/lessonRows';

interface LessonCardProps {
  lesson: LessonItem;
  onItemSelect: (item: LessonItem) => void;
  onTrashItem: (id: string) => void;
  onRenameLesson?: (id: string, newName: string) => void;
  onSuggestLessonName?: (id: string) => Promise<string | null>;
  activeMenu: string | null;
  setActiveMenu: (id: string | null) => void;
}

export function LessonCard({
  lesson,
  onItemSelect,
  onTrashItem,
  onRenameLesson,
  onSuggestLessonName,
  activeMenu,
  setActiveMenu,
}: LessonCardProps) {
  const [isRenaming, setIsRenaming] = useState(false);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [editName, setEditName] = useState(lesson.name);
  const inputRef = useRef<HTMLInputElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isRenaming && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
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
      className="lesson-card group relative cursor-pointer border-b border-gray-800 hover:bg-gray-800/60"
    >
      <div className="flex min-h-[52px] items-center min-w-0 gap-3 px-2 py-1">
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
              className="w-full min-w-0 bg-gray-950 border border-gray-500 text-white text-[15px] rounded px-1.5 py-1.5 outline-none"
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
            <RowText name={<span title={lesson.name}>{lesson.name}</span>} sub={lesson.hasMedia ? lessonRowText(lesson) : 'File missing'} />
            <div className="relative shrink-0">
              <button
                ref={menuBtnRef}
                type="button"
                disabled={isSuggesting}
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveMenu(activeMenu === lesson.id ? null : lesson.id);
                }}
                className={`min-h-11 shrink-0 pl-3 text-[13px] transition-colors disabled:opacity-60 ${
                  mainMenuOpen
                    ? 'text-gray-100'
                    : 'text-gray-500 hover:text-gray-100'
                }`}
                aria-label="Lesson actions"
              >
                {isSuggesting ? 'Suggesting…' : 'More'}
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
                {onSuggestLessonName && (
                  <MenuItem
                    onClick={() => {
                      setActiveMenu(null);
                      setIsSuggesting(true);
                      void onSuggestLessonName(lesson.id)
                        .then((suggested) => {
                          if (suggested) {
                            setEditName(suggested);
                            setIsRenaming(true);
                          }
                        })
                        .finally(() => setIsSuggesting(false));
                    }}
                  >
                    Suggest name
                  </MenuItem>
                )}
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
