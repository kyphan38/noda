// A link from navi opens Talk with a preset or a draft in the URL fragment (#): the browser
// does not send it to a server, but it can stay in browser history. navi builds no link for
// text with internal data, and the form here checks again. The prefill moves to
// sessionStorage at once, so it lives through sign-in, and the fragment is cleared.

import { TALK_PRESETS } from '@/lib/talk/presets';

export const PENDING_KEY = 'noda.talk.pendingPrefill';
/** Sent when a link lands in an open Talk tab (only the fragment changed). */
export const PREFILL_EVENT = 'noda:talk-prefill';
const MAX_TITLE = 80;
const MAX_NOTES = 2000;

export type Prefill = { kind: 'preset'; presetId: string } | { kind: 'draft'; title: string; notes: string };

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** `#preset=explain-pm` or `#draftTitle=..&draftNotes=..` -> a prefill, or null. */
export function parsePrefill(hash: string): Prefill | null {
  let p: URLSearchParams;
  try {
    p = new URLSearchParams(hash.replace(/^#/, ''));
  } catch {
    return null;
  }
  const preset = p.get('preset');
  if (preset) return TALK_PRESETS.some((x) => x.id === preset) ? { kind: 'preset', presetId: preset } : null;
  const title = (p.get('draftTitle') ?? '').trim().slice(0, MAX_TITLE);
  const notes = (p.get('draftNotes') ?? '').replace(/\r/g, '').trim().slice(0, MAX_NOTES);
  return title || notes ? { kind: 'draft', title, notes } : null;
}

/** sessionStorage, or null where reading it throws (Safari with storage blocked). */
export function pendingStore(): Store | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** Saves a prefill from the fragment. Returns true when the fragment should be cleared. */
export function stashPrefill(store: Store, hash: string): boolean {
  const found = parsePrefill(hash);
  if (!found) return false;
  try {
    store.setItem(PENDING_KEY, JSON.stringify(found));
  } catch {
    // Private mode: the link is ignored.
  }
  return true;
}

/** Reads and removes the saved prefill (one use only). */
export function takePrefill(store: Store): Prefill | null {
  let raw: string | null = null;
  try {
    raw = store.getItem(PENDING_KEY);
    store.removeItem(PENDING_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as Prefill;
    if (d?.kind === 'preset') return parsePrefill(`preset=${encodeURIComponent(d.presetId)}`);
    if (d?.kind === 'draft') return parsePrefill(new URLSearchParams({ draftTitle: d.title ?? '', draftNotes: d.notes ?? '' }).toString());
  } catch {
    // Broken value: drop it.
  }
  return null;
}
