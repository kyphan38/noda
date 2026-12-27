'use client';

import { useCallback, useRef, useState } from 'react';

import { SettingsList } from '@/components/nav/SettingsList';
import { Menu } from '@/components/ui/menu';
import { cn } from '@/lib/utils';

/** Look of one place in the nav: a word, on a soft pill when active. */
export const navItemClass = (on: boolean) =>
  cn('block w-full rounded-lg px-1 py-3 text-center text-[13px]', on ? 'bg-gray-800 font-medium text-gray-100' : 'text-gray-500 hover:text-gray-100');

/** Settings at the bottom of the rail. A phone has SettingsSheet on Today. */
export function SettingsMenu({ onLogout }: { onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);

  return (
    <div>
      <button ref={button} type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={navItemClass(open)}>
        Settings
      </button>
      <Menu open={open} anchorRef={button} onClose={close} placement="right" className="w-60">
        <SettingsList onClose={close} onLogout={onLogout} />
      </Menu>
    </div>
  );
}
