/** Readable query params for the selected lesson; `id` is the source of truth for hydration. */

export function slugifyForUrl(name: string): string {
  const s = name
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  return s.length > 0 ? s.slice(0, 80) : 'item';
}

export function buildItemSearchString(row: { id: string; name: string }): string {
  const slug = slugifyForUrl(row.name);
  return `lesson=${encodeURIComponent(slug)}&id=${encodeURIComponent(row.id)}`;
}

export type ParsedUrlSelection =
  | { kind: 'legacy-item'; id: string }
  | { kind: 'lesson'; id: string }
  /** `?open=latest`: the lesson opened most recently (used by home-screen shortcuts). */
  | { kind: 'latest' };

export function parseItemFromSearch(search: string): ParsedUrlSelection | null {
  const q = search.startsWith('?') ? search.slice(1) : search;
  const params = new URLSearchParams(q);
  if (params.get('open') === 'latest') {
    return { kind: 'latest' };
  }
  const legacy = params.get('item');
  if (legacy) {
    return { kind: 'legacy-item', id: legacy };
  }
  const id = params.get('id');
  if (id && params.get('lesson')) {
    return { kind: 'lesson', id };
  }
  return null;
}

/** First id in newest-first order that is still a live lesson. */
export function pickLatestLessonId(
  recentIds: readonly string[],
  rows: readonly { id: string; isTrashed?: boolean }[]
): string | null {
  const live = new Set(rows.filter((r) => !r.isTrashed).map((r) => r.id));
  return recentIds.find((id) => live.has(id)) ?? null;
}

/** Puts the open lesson in the address, so a reload or Back finds it again. */
export function pushItemHistoryState(row: { id: string; name: string }) {
  const qs = buildItemSearchString(row);
  const url = new URL(window.location.href);
  // A long upload can end after the user left Listen: leave the other page's address alone.
  if (url.pathname !== '/') return;
  const cur = url.search.startsWith('?') ? url.search.slice(1) : url.search;
  if (cur === qs) return;
  window.history.pushState({ itemId: row.id, itemType: 'lesson' }, '', `${url.pathname}?${qs}`);
}
