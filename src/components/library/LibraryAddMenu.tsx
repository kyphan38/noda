'use client';

import { useCallback, useRef, useState } from 'react';
import { HeadWord } from '@/components/ui/heading';
import { Menu, MenuItem } from '@/components/ui/menu';

/** The one "New" of the library: a lesson or a folder. */
export function LibraryAddMenu({ onNewLesson, onNewFolder }: { onNewLesson: () => void; onNewFolder: () => void }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);

  const pick = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };

  return (
    <>
      <HeadWord ref={button} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        New
      </HeadWord>
      <Menu open={open} anchorRef={button} onClose={close}>
        <MenuItem onClick={pick(onNewLesson)}>New lesson</MenuItem>
        <MenuItem onClick={pick(onNewFolder)}>New folder</MenuItem>
      </Menu>
    </>
  );
}
