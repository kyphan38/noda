import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

export const noticeClass = 'font-medium text-gray-100';

/** A problem, in ink and bold: this app has no red. Empty renders nothing. */
export function Notice({ className, children, ...props }: ComponentProps<'p'>) {
  if (!children) return null;
  return (
    <p role="alert" className={cn('text-xs', noticeClass, className)} {...props}>
      {children}
    </p>
  );
}
