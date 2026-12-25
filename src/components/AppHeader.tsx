'use client';

import React, { useCallback, useRef, useState, useSyncExternalStore } from 'react';
import type { AppMode, LessonItem, Sentence } from '@/types';
import { LessonTalkModal } from '@/components/LessonTalkModal';
import { Menu, MenuItem } from '@/components/ui/menu';
import { cn } from '@/lib/utils';
import { LESSON_MODES } from '@/constants';
import { DICTATION_VIEWS, dictationViewStore } from '@/lib/dictation-view';
import { useIndicator } from '@/hooks/useIndicator';

/** The mode tabs with one shared pill that slides to the active tab. */
function ModeTabs({
  appMode,
  onModeChange,
}: {
  appMode: AppMode;
  onModeChange: (mode: AppMode) => void | Promise<void>;
}) {
  const { container, indicator } = useIndicator<HTMLElement, HTMLSpanElement>(appMode);
  return (
    <nav ref={container} className="mode-tabs" aria-label="Lesson mode">
      <span ref={indicator} aria-hidden="true" className="mode-tab-pill" />
      {LESSON_MODES.map(({ mode, label }) => (
        <button
          key={mode}
          type="button"
          className={cn('mode-tab', appMode === mode && 'active')}
          data-active={appMode === mode}
          aria-current={appMode === mode ? 'page' : undefined}
          onClick={() => void onModeChange(mode)}
        >
          {label}
        </button>
      ))}
    </nav>
  );
}

export type HeaderSelectedItem = {
  id: string;
  type: 'lesson';
  data: LessonItem;
};

export interface AppHeaderProps {
  /** Closes the lesson and shows the library. */
  onBack: () => void;
  selectedItem: HeaderSelectedItem | null;
  appMode: AppMode;
  onModeChange: (mode: AppMode) => void | Promise<void>;
  headerItemMenuOpen: boolean;
  setHeaderItemMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  onRenameCurrent: () => void;
  onDeleteCurrent: () => void;
  /** Share of the lesson done in the current tab; null in listen. */
  modeProgress: number | null;
  /** Clears the current tab's progress; absent in listen. */
  onResetProgress?: () => void;
  /** The open lesson's sentences, for Retell. */
  transcript?: Sentence[];
}

export function AppHeader({
  onBack,
  selectedItem,
  appMode,
  onModeChange,
  headerItemMenuOpen,
  setHeaderItemMenuOpen,
  onRenameCurrent,
  onDeleteCurrent,
  modeProgress,
  onResetProgress,
  transcript = [],
}: AppHeaderProps) {
  const [retellOpen, setRetellOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeMenu = useCallback(() => setHeaderItemMenuOpen(false), [setHeaderItemMenuOpen]);
  const modeLabel = LESSON_MODES.find((m) => m.mode === appMode)?.label ?? appMode;
  const dictationView = useSyncExternalStore(dictationViewStore.subscribe, dictationViewStore.get, dictationViewStore.getServer);
  if (!selectedItem) return null;
  return (
    <header className="app-header">
      <div className="header-left">
        <button type="button" onClick={onBack} className="py-2 pr-2 text-sm text-gray-400 hover:text-gray-100 max-md:-ml-3 max-md:px-4 max-md:py-2.5 max-md:text-lg max-md:leading-5" aria-label="Back to lessons">
          ← <span className="max-md:hidden">Lessons</span>
        </button>
      </div>

        <div className="mode-tabs-container">
          <ModeTabs appMode={appMode} onModeChange={onModeChange} />
          <p className="max-w-full truncate text-xs text-gray-500" title={selectedItem.data.name}>
            <span className="text-gray-300">{selectedItem.data.name}</span>
            {modeProgress !== null && (
              <span className="tabular-nums">
                {' '}
                · {modeProgress}%
              </span>
            )}
            {appMode === 'dictation' && dictationView !== 'sentence' && ` · ${dictationView === 'gaps' ? 'gaps' : 'paragraphs'}`}
          </p>
        </div>

      <div
        className="relative z-20 flex shrink-0 items-center justify-end"
      >
        <>
            <button
              ref={menuButton}
              type="button"
              onClick={() => setHeaderItemMenuOpen((o) => !o)}
              className="py-2.5 pl-3 text-sm text-gray-400 hover:text-gray-100"
              aria-expanded={headerItemMenuOpen}
              aria-label="Lesson actions"
            >
              More
            </button>
            <Menu open={headerItemMenuOpen} anchorRef={menuButton} onClose={closeMenu}>
              {appMode === 'dictation' && transcript.length > 0 && (
                <div role="group" aria-label="Dictation by" className="mb-1 border-b border-gray-800 pb-1">
                  {DICTATION_VIEWS.map((v) => (
                    <MenuItem
                      key={v.id}
                      role="menuitemradio"
                      aria-checked={dictationView === v.id}
                      strong={dictationView === v.id}
                      onClick={() => {
                        closeMenu();
                        dictationViewStore.set(v.id);
                      }}
                    >
                      {v.label}
                      {dictationView === v.id && <span className="ml-auto text-xs font-normal text-gray-500">on</span>}
                    </MenuItem>
                  ))}
                </div>
              )}
              <MenuItem
                onClick={() => {
                  closeMenu();
                  onRenameCurrent();
                }}
              >
                Rename
              </MenuItem>
              {transcript.length > 0 && (
                <MenuItem
                  onClick={() => {
                    setHeaderItemMenuOpen(false);
                    setRetellOpen(true);
                  }}
                >
                  Speak about it
                </MenuItem>
              )}
              {onResetProgress && (
                <MenuItem aria-label={`Reset ${appMode} progress`} onClick={onResetProgress}>
                  Reset {modeLabel.toLowerCase()}
                </MenuItem>
              )}
              <MenuItem strong onClick={onDeleteCurrent}>
                Delete
              </MenuItem>
            </Menu>
        </>
      </div>
      {retellOpen && (
        <LessonTalkModal
          lesson={{ id: selectedItem.id, name: selectedItem.data.name }}
          transcript={transcript}
          onClose={() => setRetellOpen(false)}
        />
      )}
    </header>
  );
}
