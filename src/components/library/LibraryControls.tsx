'use client';

import { useCallback, useRef, useState } from 'react';
import { Menu, MenuItem } from '@/components/ui/menu';
import {
  LENGTH_FILTER_OPTIONS,
  SORT_OPTIONS,
  STATUS_FILTER_OPTIONS,
  type LibraryLengthFilter,
  type LibrarySort,
  type LibraryStatusFilter,
} from '@/lib/libraryFilter';
import { cn } from '@/lib/utils';

type OpenMenu = 'status' | 'length' | 'sort' | null;

interface LibraryControlsProps {
  status: LibraryStatusFilter;
  length: LibraryLengthFilter;
  sort: LibrarySort;
  shownCount: number;
  totalCount: number;
  onStatusChange: (status: LibraryStatusFilter) => void;
  onLengthChange: (length: LibraryLengthFilter) => void;
  onSortChange: (sort: LibrarySort) => void;
  onClearFilters: () => void;
}

const pillClass =
  'min-h-8 rounded-md border px-2.5 text-xs transition-colors outline-none focus-visible:border-gray-400';

export function LibraryControls({
  status,
  length,
  sort,
  shownCount,
  totalCount,
  onStatusChange,
  onLengthChange,
  onSortChange,
  onClearFilters,
}: LibraryControlsProps) {
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const statusRef = useRef<HTMLButtonElement>(null);
  const lengthRef = useRef<HTMLButtonElement>(null);
  const sortRef = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpenMenu(null), []);

  const statusActive = status !== 'all';
  const lengthActive = length !== 'all';
  const statusLabel = statusActive
    ? (STATUS_FILTER_OPTIONS.find((o) => o.value === status)?.label ?? 'Status')
    : 'Status';
  const lengthLabel = lengthActive
    ? (LENGTH_FILTER_OPTIONS.find((o) => o.value === length)?.label ?? 'Length')
    : 'Length';
  const sortLabel = SORT_OPTIONS.find((o) => o.value === sort)?.label ?? 'Name';
  const hasFilter = statusActive || lengthActive;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          ref={statusRef}
          type="button"
          aria-expanded={openMenu === 'status'}
          onClick={() => setOpenMenu((m) => (m === 'status' ? null : 'status'))}
          className={cn(
            pillClass,
            statusActive
              ? 'border-gray-500 text-gray-100 hover:border-gray-400'
              : 'border-gray-800 text-gray-400 hover:border-gray-700 hover:text-gray-200'
          )}
        >
          {statusLabel}
        </button>
        <Menu open={openMenu === 'status'} anchorRef={statusRef} onClose={close}>
          {STATUS_FILTER_OPTIONS.map((opt) => (
            <MenuItem
              key={opt.value}
              role="menuitemradio"
              aria-checked={status === opt.value}
              onClick={() => {
                onStatusChange(opt.value);
                close();
              }}
            >
              <span className="flex-1">{opt.label}</span>
              {status === opt.value && <span className="text-gray-400">•</span>}
            </MenuItem>
          ))}
        </Menu>

        <button
          ref={lengthRef}
          type="button"
          aria-expanded={openMenu === 'length'}
          onClick={() => setOpenMenu((m) => (m === 'length' ? null : 'length'))}
          className={cn(
            pillClass,
            lengthActive
              ? 'border-gray-500 text-gray-100 hover:border-gray-400'
              : 'border-gray-800 text-gray-400 hover:border-gray-700 hover:text-gray-200'
          )}
        >
          {lengthLabel}
        </button>
        <Menu open={openMenu === 'length'} anchorRef={lengthRef} onClose={close}>
          {LENGTH_FILTER_OPTIONS.map((opt) => (
            <MenuItem
              key={opt.value}
              role="menuitemradio"
              aria-checked={length === opt.value}
              onClick={() => {
                onLengthChange(opt.value);
                close();
              }}
            >
              <span className="flex-1">{opt.label}</span>
              {length === opt.value && <span className="text-gray-400">•</span>}
            </MenuItem>
          ))}
        </Menu>

        {hasFilter && (
          <>
            <button
              type="button"
              onClick={onClearFilters}
              className="min-h-8 px-1.5 text-xs text-gray-500 hover:text-gray-100"
            >
              Clear
            </button>
            <span className="text-xs text-gray-500 tabular-nums">
              {shownCount} of {totalCount}
            </span>
          </>
        )}
      </div>

      <button
        ref={sortRef}
        type="button"
        aria-expanded={openMenu === 'sort'}
        onClick={() => setOpenMenu((m) => (m === 'sort' ? null : 'sort'))}
        className={cn(
          pillClass,
          'border-gray-800 text-gray-400 hover:border-gray-700 hover:text-gray-200'
        )}
      >
        Sort: {sortLabel}
      </button>
      <Menu open={openMenu === 'sort'} anchorRef={sortRef} onClose={close}>
        {SORT_OPTIONS.map((opt) => (
          <MenuItem
            key={opt.value}
            role="menuitemradio"
            aria-checked={sort === opt.value}
            onClick={() => {
              onSortChange(opt.value);
              close();
            }}
          >
            <span className="flex-1">{opt.label}</span>
            {sort === opt.value && <span className="text-gray-400">•</span>}
          </MenuItem>
        ))}
      </Menu>
    </div>
  );
}
