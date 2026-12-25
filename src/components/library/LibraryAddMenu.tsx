'use client';

import { useCallback, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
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
      <Button ref={button} variant="quiet" size="sm" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="max-md:h-9">
        New
      </Button>
      <Menu open={open} anchorRef={button} onClose={close}>
        <MenuItem onClick={pick(onNewLesson)}>New lesson</MenuItem>
        <MenuItem onClick={pick(onNewFolder)}>New folder</MenuItem>
      </Menu>
    </>
  );
}
