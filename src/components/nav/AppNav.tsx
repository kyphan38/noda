'use client';

import { useSyncExternalStore, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

import { navItemClass, SettingsMenu } from '@/components/nav/SettingsMenu';
import { NAV_SPACES, navFocusStore, OPEN_LIBRARY_EVENT, spaceForPath, type NavSpace } from '@/lib/nav';
import { isPlainClick, tabTransition } from '@/shared/motion/tabTransition';

/** A place in the app: just its word, on a soft pill when you are there. */
function NavLinks({ active }: { active: NavSpace | null }) {
  const router = useRouter();
  return NAV_SPACES.map(({ id, label, href }) => {
    const on = active === id;
    return (
      <Link
        key={id}
        href={href}
        // A tab tap crossfades the page (motion.css); every other move swaps at once.
        onClick={(e) => {
          if (id === 'listen' && on && isPlainClick(e)) {
            // Already on that page with a lesson open: close the lesson instead of loading it again.
            e.preventDefault();
            window.dispatchEvent(new Event(OPEN_LIBRARY_EVENT));
          } else tabTransition(e, href, router.push);
        }}
        aria-current={on ? 'page' : undefined}
        className={navItemClass(on)}
      >
        {label}
      </Link>
    );
  });
}

/** Desktop: a narrow rail on the left. Hidden on a phone. */
export function NavRail({ onLogout }: { onLogout: () => void }) {
  const active = spaceForPath(usePathname());
  return (
    <nav
      aria-label="Main"
      style={{ viewTransitionName: 'tab-rail' }}
      className="relative z-[55] hidden w-20 shrink-0 flex-col justify-between border-r border-gray-800 bg-gray-900 px-1.5 py-3 md:flex"
    >
      <div className="flex flex-col gap-1">
        <NavLinks active={active} />
      </div>
      <SettingsMenu placement="rail" onLogout={onLogout} />
    </nav>
  );
}

/** Phone: a tab bar at the bottom. Hidden on desktop and while a lesson or talk is open. */
export function NavBar({ onLogout }: { onLogout: () => void }) {
  const active = spaceForPath(usePathname());
  const focused = useSyncExternalStore(navFocusStore.subscribe, navFocusStore.get, navFocusStore.getServer);
  if (focused) return null;
  return (
    <nav
      aria-label="Main"
      style={{ viewTransitionName: 'tab-bar' }}
      className="relative z-30 grid shrink-0 grid-cols-5 gap-1 border-t border-gray-800 bg-gray-950 px-1.5 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] md:hidden"
    >
      <NavLinks active={active} />
      <SettingsMenu placement="bar" onLogout={onLogout} />
    </nav>
  );
}

/** Rail + content + bottom bar, pinned to the screen so a hard swipe never moves the bar. The content scrolls on its own. */
export function AppShell({ onLogout, children }: { onLogout: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden bg-gray-950 text-gray-100 md:flex-row">
      <NavRail onLogout={onLogout} />
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>
      <NavBar onLogout={onLogout} />
    </div>
  );
}
