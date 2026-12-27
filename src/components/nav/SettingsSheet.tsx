'use client';

import { useCallback, useState } from 'react';

import { SettingsList } from '@/components/nav/SettingsList';
import { HeadWord } from '@/components/ui/heading';
import { Sheet } from '@/components/ui/sheet';

/** Settings on a phone: a word at the top of Today that opens a sheet. A computer has it in the rail. */
export function SettingsSheet({ onLogout }: { onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <HeadWord aria-expanded={open} onClick={() => setOpen(true)} className="md:hidden">
        Settings
      </HeadWord>
      {open && (
        <Sheet title="Settings" onClose={close}>
          <div className="-mx-3 divide-y divide-gray-800 border-y border-gray-800 [&>*]:min-h-[52px] [&>*]:text-[15px]">
            <SettingsList onClose={close} onLogout={onLogout} />
          </div>
        </Sheet>
      )}
    </>
  );
}
