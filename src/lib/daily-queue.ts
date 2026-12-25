// noda - Daily queue: today's short review, from dictation misses and Talk mistakes. Pure.
import type { MissRow } from './dictation-misses';
import { isWaiting } from './miss-schedule';

/** Lines to hear and write again each day. */
export const DAILY_LINES = 8;
/** Of those, at most this many are reviews that came due, so new misses always get a turn. */
export const DAILY_DUE = 6;
/** A line missed this recently was just practiced in its lesson; it waits a bit. */
export const FRESH_MS = 12 * 60 * 60 * 1000;

/**
 * Lines for today, only from lessons that can play here (`playable`). First the reviews
 * that came due (longest overdue first), then lines never reviewed: not missed in the last
 * FRESH_MS, most misses first, then the oldest miss (it has waited longest).
 */
export function pickDailyLines(rows: readonly MissRow[], playable: ReadonlySet<string>, now: number, n = DAILY_LINES): MissRow[] {
  const open = rows.filter((r) => r.n > 0 && playable.has(r.lessonId) && !isWaiting(r, now));
  const due = open.filter((r) => r.due).sort((a, b) => a.due! - b.due!);
  const fresh = open.filter((r) => !r.due && now - r.at >= FRESH_MS).sort((a, b) => b.n - a.n || a.at - b.at);
  // Reviews give up places only to new misses that are really there.
  const dueCount = Math.min(due.length, Math.max(DAILY_DUE, n - fresh.length), n);
  return [...due.slice(0, dueCount), ...fresh.slice(0, n - dueCount)];
}

/** Local calendar day, e.g. 2026-11-26: "today" turns over at the user's midnight. */
export function dayKey(now: number): string {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
