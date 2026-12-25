import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

/** A list of plain rows with a hairline between them. It hangs out a little, so the text lines up with the heading. */
export function RowList({ className, ...props }: ComponentProps<'ul'>) {
  return <ul className={cn('-mx-2 divide-y divide-gray-800 border-y border-gray-800', className)} {...props} />;
}

/** The tappable line of a row. It goes inside an `li`, which may hold more below it. */
export function Row({ className, ...props }: Omit<ComponentProps<'button'>, 'type'>) {
  return <button type="button" className={cn('flex w-full items-center gap-3 px-2 py-3 text-left hover:bg-gray-800/60', className)} {...props} />;
}
