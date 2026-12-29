'use client';

import React, { useCallback, useRef, useState } from 'react';
import type { AppMode, LessonItem, Sentence } from '@/types';
import { LessonTalkModal } from '@/components/LessonTalkModal';
import { Menu, MenuItem } from '@/components/ui/menu';
import { Tabs } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { LESSON_MODES } from '@/constants';
import { PRACTICE_WAYS, practiceWayStore } from '@/lib/practice-way';
import { useIndicator } from '@/hooks/useIndicator';
import { usePracticeWay } from '@/hooks/usePracticeWay';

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
  onSuggestRenameCurrent?: () => void;
  isSuggestingName?: boolean;
  onDeleteCurrent: () => void;
  /** Share of the lesson done in the current tab; null in listen. */
  modeProgress: number | null;
  /** Clears the current tab's progress; absent in listen. */
  onResetProgress?: () => void;
  /** Shows the current tab's results; absent in listen. */
  onShowResults?: () => void;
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
  onSuggestRenameCurrent,
  isSuggestingName = false,
  onDeleteCurrent,
  modeProgress,
  onResetProgress,
  onShowResults,
  transcript = [],
}: AppHeaderProps) {
  const [retellOpen, setRetellOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeMenu = useCallback(() => setHeaderItemMenuOpen(false), [setHeaderItemMenuOpen]);
  const modeLabel = LESSON_MODES.find((m) => m.mode === appMode)?.label ?? appMode;
  const way = usePracticeWay(appMode);
  if (!selectedItem) return null;
  return (
    <header className="app-header">
      <div className="flex items-center gap-2">
        <button type="button" onClick={onBack} className="min-h-11 min-w-14 shrink-0 px-1 text-left text-sm text-gray-400 hover:text-gray-100 md:min-w-20" aria-label="Back to Listen">
          ← <span className="max-md:hidden">Listen</span>
        </button>
        <h1 className="min-w-0 flex-1 truncate text-center text-sm text-gray-400" title={selectedItem.data.name}>
          {selectedItem.data.name}
          {modeProgress !== null && <span className="text-gray-500 tabular-nums"> · {modeProgress}%</span>}
        </h1>
        <button
          ref={menuButton}
          type="button"
          disabled={isSuggestingName}
          onClick={() => setHeaderItemMenuOpen((o) => !o)}
          className="min-h-11 min-w-14 shrink-0 px-1 text-right text-sm text-gray-400 hover:text-gray-100 disabled:opacity-60 md:min-w-20"
          aria-expanded={headerItemMenuOpen}
          aria-label="Lesson actions"
        >
          {isSuggestingName ? 'Suggesting…' : 'More'}
        </button>
      </div>

      <div className="flex flex-col items-center">
        <ModeTabs appMode={appMode} onModeChange={onModeChange} />
        {transcript.length > 0 && (
          <Tabs
            choice
            label="Way to practise"
            items={PRACTICE_WAYS[appMode]}
            value={way}
            onChange={(w) => practiceWayStore.set(appMode, w)}
            className="justify-center text-[13px]"
          />
        )}
      </div>

      <Menu open={headerItemMenuOpen} anchorRef={menuButton} onClose={closeMenu}>
        <MenuItem
          onClick={() => {
            closeMenu();
            onRenameCurrent();
          }}
        >
          Rename
        </MenuItem>
        {onSuggestRenameCurrent && (
          <MenuItem
            disabled={isSuggestingName}
            onClick={() => {
              closeMenu();
              onSuggestRenameCurrent();
            }}
          >
            Suggest name
          </MenuItem>
        )}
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
        {onShowResults && (
          <MenuItem
            onClick={() => {
              closeMenu();
              onShowResults();
            }}
          >
            Results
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
