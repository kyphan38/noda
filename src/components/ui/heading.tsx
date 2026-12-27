import type { ReactNode } from 'react';

import Link from 'next/link';

import { cn } from '@/lib/utils';

/** Name of a part of a page, with a small note at the right. */
export function Heading({ note, className, children }: { note?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <h2 className={cn('flex items-baseline justify-between gap-3 text-sm font-medium text-gray-400', className)}>
      <span className="min-w-0 truncate">{children}</span>
      {note && <span className="shrink-0 text-[13px] font-normal text-gray-500 tabular-nums">{note}</span>}
    </h2>
  );
}

const backClass = 'block w-fit max-w-full truncate py-2 pr-3 text-left text-sm text-gray-400 hover:text-gray-100 max-md:min-h-11';

/** The way back: a link to a page, or a button inside one. */
export function Back({ to, ...go }: { to: string } & ({ href: string } | { onClick: () => void })) {
  if ('href' in go)
    return (
      <Link href={go.href} className={backClass}>
        ← {to}
      </Link>
    );
  return (
    <button type="button" onClick={go.onClick} className={backClass}>
      ← {to}
    </button>
  );
}

/** Top of a page: the way back, the title, one word at the right and a quiet line under it. */
export function PageHead({ title, back, action, children }: { title: string; back?: ReactNode; action?: ReactNode; children?: ReactNode }) {
  return (
    <header>
      {back}
      <div className="flex min-h-11 items-center justify-between gap-4">
        <h1 className="min-w-0 break-words text-2xl font-semibold leading-tight tracking-tight text-gray-100">{title}</h1>
        {action}
      </div>
      {children && <div className="text-sm text-gray-400 tabular-nums">{children}</div>}
    </header>
  );
}

/** A page action that is just a word, at the right of the title. */
export function HeadWord({ className, ...props }: Omit<React.ComponentProps<'button'>, 'type'>) {
  return <button type="button" className={cn('min-h-11 shrink-0 pl-3 text-[15px] text-gray-400 hover:text-gray-100', className)} {...props} />;
}

/** The one thing to do next on a page: its name in large type, or a big number. */
export function Focus({ title, number, before, after, children }: { title?: ReactNode; number?: ReactNode; before?: ReactNode; after?: ReactNode; children?: ReactNode }) {
  return (
    <section className="tabular-nums">
      {before && <p className="text-sm text-gray-400">{before}</p>}
      {number !== undefined && <p className="text-[52px] font-semibold leading-none tracking-tight text-gray-100">{number}</p>}
      {title && <p className="break-words text-[22px] leading-snug tracking-tight text-gray-100">{title}</p>}
      {after && <p className={cn('text-sm text-gray-400', number !== undefined && 'mt-1')}>{after}</p>}
      {children && <div className="mt-4 space-y-2.5">{children}</div>}
    </section>
  );
}
