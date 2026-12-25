'use client';

import { useCallback, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { BookOpen, Download, LogOut, Monitor, Moon, Settings, Sun } from 'lucide-react';

import { BackgroundMusicSettings } from '@/components/nav/BackgroundMusicSettings';
import { Menu, MenuItem, menuItemClass } from '@/components/ui/menu';
import { useExportAll } from '@/hooks/useExportAll';
import { themeStore, type Theme } from '@/lib/theme';
import { cn } from '@/lib/utils';

const THEMES: readonly Theme[] = ['system', 'light', 'dark'];
const THEME_ICONS = { system: Monitor, light: Sun, dark: Moon } as const;

/** Gear button with theme, background music, export, guide and log out. */
export function SettingsMenu({ placement, onLogout, className }: { placement: 'rail' | 'bar'; onLogout: () => void; className?: string }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const theme = useSyncExternalStore(themeStore.subscribe, themeStore.get, themeStore.getServer);
  const ThemeIcon = THEME_ICONS[theme];
  const { exporting, exportAll } = useExportAll();

  return (
    <div className={className}>
      <button
        ref={button}
        type="button"
        aria-label="Settings"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'flex w-full flex-col items-center gap-0.5 rounded-lg py-2 text-[11px] transition-colors',
          open ? 'text-white' : 'text-gray-500 hover:text-gray-100'
        )}
      >
        <span className={cn('rounded-full px-3 py-0.5', open && 'bg-gray-800')}>
          <Settings size={20} aria-hidden />
        </span>
        {placement === 'bar' && <span>Settings</span>}
      </button>
      <Menu open={open} anchorRef={button} onClose={close} placement={placement === 'rail' ? 'right' : 'above'} className="w-60">
        {/* Shared look: Theme is one row of words, system · light · dark. */}
        <div className="flex items-center gap-2.5 px-3 py-2 text-sm text-gray-300">
          <ThemeIcon size={16} aria-hidden />
          <span className="flex-1">Theme</span>
          <span role="radiogroup" aria-label="Theme" className="flex gap-1.5 text-xs">
            {THEMES.map((t, i) => (
              <span key={t} className="flex gap-1.5">
                {i > 0 && <span className="text-gray-600" aria-hidden>·</span>}
                <button
                  type="button"
                  role="radio"
                  aria-checked={theme === t}
                  onClick={() => themeStore.set(t)}
                  className={theme === t ? 'font-medium text-gray-100' : 'text-gray-500 hover:text-gray-100'}
                >
                  {t}
                </button>
              </span>
            ))}
          </span>
        </div>
        <BackgroundMusicSettings />
        <MenuItem icon={<Download size={16} aria-hidden />} disabled={exporting} onClick={() => void exportAll()}>
          {exporting ? 'Exporting…' : 'Export data'}
        </MenuItem>
        <Link href="/guide" className={cn(menuItemClass, "after:content-['›']")} onClick={() => setOpen(false)}>
          <BookOpen size={16} aria-hidden /> Guide
        </Link>
        <MenuItem
          icon={<LogOut size={16} aria-hidden />}
          onClick={() => {
            setOpen(false);
            onLogout();
          }}
        >
          Log out
        </MenuItem>
      </Menu>
    </div>
  );
}
