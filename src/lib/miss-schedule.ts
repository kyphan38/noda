// noda - When a missed dictation line comes back. Pure.
import type { MissItem } from './dictation-misses';

/** Days until the next review after each right answer in a row. One more right answer after the last and the line is done. */
export const REVIEW_DAYS = [1, 3, 7, 21] as const;

/** 'clean': right at the first try. 'helped': right after a wrong check or after seeing the text. */
export type ReviewResult = 'clean' | 'helped';

export type MissSchedule = { step: number; due: number };

/** Local midnight `days` after `now`, so "tomorrow" is ready at any hour of that day. */
export function startOfDayAfter(now: number, days: number): number {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime();
}

/** The next review of a line just written right, or null when it is learned and leaves for good. */
export function nextReview(item: Pick<MissItem, 'step'>, result: ReviewResult, now: number): MissSchedule | null {
  if (result === 'helped') return { step: 0, due: startOfDayAfter(now, 1) };
  const step = item.step ?? 0;
  if (step >= REVIEW_DAYS.length) return null;
  return { step: step + 1, due: startOfDayAfter(now, REVIEW_DAYS[step]) };
}

/** Still on the list: not learned and not reviewed on another device since. */
export const isDue = (item: Pick<MissItem, 'n' | 'due'> | undefined, now: number): boolean => !!item && item.n > 0 && !isWaiting(item, now);

/** Scheduled for a later day: not in Today or on the Mistakes page until then. */
export const isWaiting = (item: Pick<MissItem, 'due'>, now: number): boolean => (item.due ?? 0) > now;
