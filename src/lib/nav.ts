// The spaces of the app and which one a path belongs to.

export type NavSpace = 'today' | 'listen' | 'talk' | 'write' | 'review';

export const NAV_SPACES: { id: NavSpace; label: string; href: string }[] = [
  { id: 'today', label: 'Today', href: '/today/' },
  // The bare `/` goes to Today (useOpenToday), so the lessons say what they want.
  { id: 'listen', label: 'Listen', href: '/?view=listen' },
  { id: 'talk', label: 'Speak', href: '/talk/' },
  { id: 'write', label: 'Write', href: '/write/' },
  { id: 'review', label: 'Review', href: '/review/' },
];

/** Listen tapped while a lesson is open on the same page: the page closes the lesson. */
export const OPEN_LIBRARY_EVENT = 'noda:open-library';

/** The space a path is in; null for pages outside them (the guide). */
export function spaceForPath(pathname: string | null | undefined): NavSpace | null {
  const first = (pathname ?? '/').split('/').filter(Boolean)[0] ?? '';
  if (first === '') return 'listen';
  if (first === 'today' || first === 'talk' || first === 'write') return first;
  if (['mistakes', 'phrases', 'words', 'progress', 'review', 'speaking'].includes(first)) return 'review';
  return null;
}

/** The page an old /review/?tab= link meant; null for Review itself. */
export function reviewRedirect(search: string): string | null {
  const tab = new URLSearchParams(search).get('tab');
  if (tab === 'mistakes') return '/mistakes/';
  if (tab === 'speaking') return '/progress/';
  if (tab === 'starred') return '/words/';
  return null;
}

// Screens that need the whole phone (a lesson, a talk) hide the bottom bar.
// A counter, so two screens mounted at once still work.
let focusCount = 0;
const listeners = new Set<() => void>();

export const navFocusStore = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  get: () => focusCount > 0,
  getServer: () => false,
  /** Marks a full-screen view as open; call the returned function when it closes. */
  enter() {
    focusCount += 1;
    listeners.forEach((l) => l());
    let done = false;
    return () => {
      if (done) return;
      done = true;
      focusCount -= 1;
      listeners.forEach((l) => l());
    };
  },
};
