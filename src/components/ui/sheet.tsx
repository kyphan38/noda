'use client';

import { useId, type ReactNode } from 'react';

import { ModalShell } from '@/components/ModalShell';
import { HeadWord } from '@/components/ui/heading';

/**
 * A panel for a few choices or a short form: from the bottom on a phone, in the middle on a computer.
 * It can close by accident (a tap outside, Esc), so typed text must live in the page, not in here.
 */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const id = useId();
  return (
    <ModalShell
      onClose={onClose}
      labelledBy={id}
      backdropClassName="z-[190] bg-black/50 max-md:items-end md:p-4"
      panelClassName="flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-xl border-t border-gray-800 bg-gray-900 md:max-w-md md:rounded-xl md:border"
      portal
    >
      <div className="flex shrink-0 items-center justify-between gap-4 px-5 pt-2">
        <h2 id={id} className="text-[15px] font-medium text-gray-100">
          {title}
        </h2>
        <HeadWord onClick={onClose}>Close</HeadWord>
      </div>
      <div className="overflow-y-auto overflow-x-hidden overscroll-x-none px-5 pb-[max(1.75rem,env(safe-area-inset-bottom))]">{children}</div>
    </ModalShell>
  );
}
