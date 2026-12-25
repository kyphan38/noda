'use client';

import { useCallback, useRef, useState } from 'react';
import { FolderPlus, Music2, Plus } from 'lucide-react';
import { Menu, MenuItem } from '@/components/ui/menu';

/** The one "+" in the sidebar: a new lesson or a new folder. */
export function SidebarAddMenu({ onNewLesson, onNewFolder }: { onNewLesson: () => void; onNewFolder: () => void }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);

  const pick = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label="New"
        title="New lesson or folder"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-gray-800 text-gray-300 hover:border-gray-600 hover:text-white"
      >
        <Plus size={18} aria-hidden />
      </button>
      <Menu open={open} anchorRef={button} onClose={close}>
        <MenuItem icon={<Music2 size={15} aria-hidden />} onClick={pick(onNewLesson)}>
          New lesson
        </MenuItem>
        <MenuItem icon={<FolderPlus size={15} aria-hidden />} onClick={pick(onNewFolder)}>
          New folder
        </MenuItem>
      </Menu>
    </>
  );
}
