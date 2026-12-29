// noda - What was practiced on each day, for every skill: week dots, the streak and what to do next. Pure.

export const SKILLS = ['listen', 'talk', 'write', 'review'] as const;
export type Skill = (typeof SKILLS)[number];

/** New dictation lines finished that day, and how many were right at the first try. Gaps apart: it is easier. */
export type LineCount = 'dictLines' | 'dictClean' | 'gapLines' | 'gapClean';

/** The counts one finished line adds to. */
export const lineCounts = (gaps: boolean, clean: boolean): LineCount[] =>
  gaps ? (clean ? ['gapLines', 'gapClean'] : ['gapLines']) : clean ? ['dictLines', 'dictClean'] : ['dictLines'];

/** users/{uid}/days/{YYYY-MM-DD}: how many times each skill was practiced, and the line counts. */
export type DayDoc = Partial<Record<Skill | LineCount, number>>;
export type Days = Map<string, DayDoc>;

const DAY = 86_400_000;
/** Missed days that do not break a streak, per 7 days. */
export const REST_DAYS_PER_WEEK = 2;
/** Dots on a row: more days than this in a week still show this many. */
export const WEEK_DOTS = 4;

/** Day in Vietnam time, like usageDay in the functions, so every device agrees. */
export function practiceDay(ts: number): string {
  return new Date(ts + 7 * 3_600_000).toISOString().slice(0, 10);
}

/** Adds talks from before `days` existed, so the old streak is kept. Days already counted stay as they are. */
export function withOldTalks(days: Days, talks: readonly { startedAt: number; turns: readonly unknown[] }[]): Days {
  const out: Days = new Map(days);
  for (const t of talks) {
    if (t.turns.length === 0) continue;
    const key = practiceDay(t.startedAt);
    const day = out.get(key);
    if (!day?.talk) out.set(key, { ...day, talk: 1 });
  }
  return out;
}

const did = (day: DayDoc | undefined, skill: Skill) => (day?.[skill] ?? 0) > 0;

/** Days in the last 7 (today too) with this skill, at most WEEK_DOTS. */
export function weekDots(days: Days, skill: Skill, now: number): number {
  let n = 0;
  for (let d = 0; d < 7; d++) if (did(days.get(practiceDay(now - d * DAY)), skill)) n++;
  return Math.min(n, WEEK_DOTS);
}

export function doneToday(days: Days, skill: Skill, now: number): boolean {
  return did(days.get(practiceDay(now)), skill);
}

/**
 * Days in a row with any skill. Today does not count against you until it is over, and
 * a missed day is a rest day while there are fewer than REST_DAYS_PER_WEEK in 7 days.
 */
export function dayStreak(days: Days, now: number): number {
  let count = 0;
  const misses: number[] = [];
  for (let d = 0; d < 366; d++) {
    const day = days.get(practiceDay(now - d * DAY));
    if (SKILLS.some((s) => did(day, s))) {
      count++;
      continue;
    }
    if (d === 0) continue;
    if (misses.filter((m) => m > d - 7).length >= REST_DAYS_PER_WEEK) break;
    misses.push(d);
  }
  return count;
}

/**
 * The skill to do next: not done today first, then the fewest days this week.
 * On a tie, the order of `ready` wins.
 */
export function nextSkill(days: Days, ready: readonly Skill[], now: number): Skill | null {
  const score = (s: Skill) => (doneToday(days, s, now) ? 100 : 0) + weekDots(days, s, now);
  return ready.reduce<Skill | null>((best, s) => (best === null || score(s) < score(best) ? s : best), null);
}
