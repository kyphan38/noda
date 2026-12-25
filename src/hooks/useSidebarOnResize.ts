import { useEffect, useRef } from 'react';

/** The sidebar lies over the page on a phone: close it when the window gets that narrow, and bring it back after. */
export function useSidebarOnResize(isMobile: boolean, decided: boolean, isOpen: boolean, setOpen: (open: boolean) => void) {
  const was = useRef<boolean | null>(null);
  const reopen = useRef(false);
  const open = useRef(isOpen);
  useEffect(() => {
    open.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    if (!decided) return;
    const before = was.current;
    was.current = isMobile;
    if (before === null || before === isMobile) return;
    if (isMobile) {
      reopen.current = open.current;
      setOpen(false);
    } else if (reopen.current) {
      setOpen(true);
    }
  }, [isMobile, decided, setOpen]);
}
