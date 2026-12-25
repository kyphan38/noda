import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

/**
 * One row of words to switch between; the current one is ink. `choice` is for a filter or a setting
 * (radio buttons to a screen reader), the default for parts of a page.
 */
export function Tabs<T extends string | number>({
  items,
  value,
  onChange,
  label,
  choice = false,
  small = false,
  className,
}: {
  items: readonly { id: T; label: ReactNode; title?: string }[];
  value: T;
  onChange: (id: T) => void;
  label?: string;
  choice?: boolean;
  small?: boolean;
  className?: string;
}) {
  return (
    <div role={choice ? 'radiogroup' : 'tablist'} aria-label={label} className={cn('flex flex-wrap items-center', small ? 'gap-x-3 text-xs' : 'gap-x-4 text-sm', className)}>
      {items.map((item) => {
        const on = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            title={item.title}
            onClick={() => onChange(item.id)}
            className={cn('shrink-0 py-1 transition-colors max-md:py-2.5', on ? 'font-medium text-gray-100' : 'text-gray-500 hover:text-gray-100')}
            {...(choice ? { role: 'radio', 'aria-checked': on } : { role: 'tab', 'aria-selected': on })}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
