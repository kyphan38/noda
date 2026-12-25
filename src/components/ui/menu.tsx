'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';

import { useEscape } from '@/hooks/useEscape';
import { cn } from '@/lib/utils';

/** Where the menu opens, seen from its button. */
export type MenuPlacement = 'below' | 'above' | 'right';

function place(r: DOMRect, placement: MenuPlacement): CSSProperties {
  const right = Math.max(4, window.innerWidth - r.right);
  if (placement === 'above') return { bottom: window.innerHeight - r.top + 8, right };
  if (placement === 'right') return { bottom: window.innerHeight - r.bottom, left: r.right + 8 };
  return { top: r.bottom + 4, right };
}

export const menuItemClass =
  'flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-gray-300 transition-colors hover:bg-gray-800 hover:text-white focus-visible:bg-gray-800 focus-visible:text-white focus-visible:outline-none disabled:opacity-50';

/** The one menu of the app. Closes on a click outside, Esc (focus goes back to its button), or a pick. */
export function Menu({
  menuId,
  open,
  anchorRef,
  onClose,
  placement = 'below',
  className,
  children,
}: {
  menuId?: string;
  open: boolean;
  anchorRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  placement?: MenuPlacement;
  /** Width, when 11rem does not fit. */
  className?: string;
  children: ReactNode;
}) {
  const [pos, setPos] = useState<CSSProperties | null>(null);
  const panel = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open || !anchorRef.current) {
      setPos(null);
      return;
    }
    const update = () => {
      if (anchorRef.current) setPos(place(anchorRef.current.getBoundingClientRect(), placement));
    };
    update();
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
    };
  }, [open, anchorRef, placement]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!anchorRef.current?.contains(t) && !panel.current?.contains(t)) onClose();
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open, anchorRef, onClose]);

  // The menu sits at the end of the page, so Tab has to start inside it.
  const shown = open && pos !== null;
  useEffect(() => {
    if (shown) panel.current?.focus({ preventScroll: true });
  }, [shown]);

  useEscape(open, () => {
    onClose();
    anchorRef.current?.focus({ preventScroll: true });
  });

  if (!shown) return null;
  return createPortal(
    <div
      ref={panel}
      id={menuId}
      role="menu"
      tabIndex={-1}
      className={cn('fixed z-[210] w-44 overflow-hidden rounded-lg border border-gray-700 bg-gray-900 py-1 outline-none', className)}
      style={pos}
      // React events bubble out of a portal: the row behind must not react to a pick.
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {children}
    </div>,
    document.body
  );
}

/** `strong` for the last, destructive line (Delete). */
export function MenuItem({
  strong = false,
  role = 'menuitem',
  children,
  ...props
}: { strong?: boolean; role?: 'menuitem' | 'menuitemradio' } & Omit<React.ComponentProps<'button'>, 'className' | 'type' | 'role'>) {
  return (
    <button type="button" role={role} className={cn(menuItemClass, strong && 'font-medium text-gray-100')} {...props}>
      {children}
    </button>
  );
}
