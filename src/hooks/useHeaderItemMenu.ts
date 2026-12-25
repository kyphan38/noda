import { useCallback, useEffect, type RefObject } from 'react';
import { useEscape } from './useEscape';

/**
 * Closes the header overflow menu on outside click or Esc; parent should reset open state when selection changes.
 */
export function useHeaderItemMenuClickOutside(
  menuOpen: boolean,
  setMenuOpen: (open: boolean) => void,
  headerMenuRef: RefObject<HTMLDivElement | null>
) {
  useEscape(menuOpen, useCallback(() => setMenuOpen(false), [setMenuOpen]));
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (headerMenuRef.current?.contains(t)) return;
      setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [menuOpen, setMenuOpen, headerMenuRef]);
}
