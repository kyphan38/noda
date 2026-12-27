'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';

import { BackgroundMusicSettings } from '@/components/nav/BackgroundMusicSettings';
import { MenuItem, menuItemClass } from '@/components/ui/menu';
import { useExportAll } from '@/hooks/useExportAll';
import { themeStore, type Theme } from '@/lib/theme';
import { cn } from '@/lib/utils';

const THEMES: readonly Theme[] = ['system', 'light', 'dark'];

/** What Settings holds, in the menu of the rail and in the sheet of the phone: theme, music, export, guide and log out. */
export function SettingsList({ onClose, onLogout }: { onClose: () => void; onLogout: () => void }) {
  const theme = useSyncExternalStore(themeStore.subscribe, themeStore.get, themeStore.getServer);
  const { exporting, exportAll } = useExportAll();

  return (
    <>
      {/* Shared look: Theme is one row of words, system · light · dark. */}
      <div className="flex items-center gap-2.5 px-3 py-2 text-sm text-gray-300">
        <span className="flex-1">Theme</span>
        <span role="radiogroup" aria-label="Theme" className="flex gap-1.5 text-xs max-md:text-sm">
          {THEMES.map((t, i) => (
            <span key={t} className="flex items-center gap-1.5">
              {i > 0 && <span className="text-gray-600" aria-hidden>·</span>}
              <button
                type="button"
                role="radio"
                aria-checked={theme === t}
                onClick={() => themeStore.set(t)}
                className={cn('max-md:py-2.5', theme === t ? 'font-medium text-gray-100' : 'text-gray-500 hover:text-gray-100')}
              >
                {t}
              </button>
            </span>
          ))}
        </span>
      </div>
      <BackgroundMusicSettings />
      <MenuItem disabled={exporting} onClick={() => void exportAll()}>
        {exporting ? 'Exporting…' : 'Export data'}
      </MenuItem>
      <Link href="/guide" className={cn(menuItemClass, "after:content-['›']")} onClick={onClose}>
        Guide
      </Link>
      <MenuItem
        onClick={() => {
          onClose();
          onLogout();
        }}
      >
        Log out
      </MenuItem>
    </>
  );
}
