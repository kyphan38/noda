import type { ComponentProps, ReactNode } from 'react';

import { cn } from '@/lib/utils';

/** A list of plain rows with a hairline between them. It hangs out a little, so the text lines up with the heading. */
export function RowList({ className, ...props }: ComponentProps<'ul'>) {
  return <ul className={cn('-mx-2 divide-y divide-gray-800 border-y border-gray-800', className)} {...props} />;
}

/** The tappable line of a row. It goes inside an `li`, which may hold more below it. */
export function Row({ className, ...props }: Omit<ComponentProps<'button'>, 'type'>) {
  return <button type="button" className={cn('flex min-h-[52px] w-full items-center gap-3 px-2 py-2.5 text-left hover:bg-gray-800/60', className)} {...props} />;
}

/** The words of a row: its name and one quiet line. */
export function RowText({ name, sub, className }: { name: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <span className={cn('min-w-0 flex-1', className)}>
      <span className="block truncate text-[15px] text-gray-100">{name}</span>
      {sub && <span className="block truncate text-[13px] text-gray-500 tabular-nums">{sub}</span>}
    </span>
  );
}

/** A short note at the end of a row. */
export function RowNote({ className, ...props }: ComponentProps<'span'>) {
  return <span className={cn('shrink-0 text-[13px] text-gray-500 tabular-nums', className)} {...props} />;
}
