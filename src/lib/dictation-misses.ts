// noda - Dictation misses: wrong letters and hints, per sentence. Pure: no React, no Firebase.
// Feeds the slow replay (N4) and the Mistakes page (N1).

/** From this many misses on a sentence, its replays play slower. */
export const SLOW_AFTER_MISSES = 2;
/** Replays of a hard sentence run at this share of the chosen speed. */
export const SLOW_FACTOR = 0.8;

const letters = (s: string) => s.replace(/ /g, '');

/** Index of the first letter that differs from the target, or -1. Spaces are not letters. */
function firstWrong(input: string, target: string): number {
  for (let i = 0; i < input.length; i++) if (input[i] !== target[i]) return i;
  return -1;
}

/**
 * The word where this change starts a new mistake, or null. Letters are matched by
 * position, so one letter left out makes every letter after it differ: only the first
 * one is a mistake, and nothing more counts until it is fixed. Deleting or retyping a
 * letter counts nothing.
 */
export function newMiss(prevAligned: string, nextAligned: string, targetNorm: string): string | null {
  const at = firstWrong(letters(nextAligned), letters(targetNorm));
  return at >= letters(prevAligned).length ? wordAtLetter(targetNorm, at) : null;
}

/** The word that is wrong now and what stands in its place, or null when all is right so far. */
export function wrongAttempt(aligned: string, targetNorm: string): { word: string; typed: string } | null {
  const input = letters(aligned);
  const at = firstWrong(input, letters(targetNorm));
  let start = 0;
  for (const word of targetNorm.split(' ')) {
    if (at >= start && at < start + word.length) return { word, typed: input.slice(start, start + word.length) };
    start += word.length;
  }
  return null;
}

/** One sentence on the Mistakes page. */
export type MissItem = {
  n: number;
  text: string;
  start: number;
  end: number;
  at: number;
  /** Reviews written right in a row (see miss-schedule.ts). Missing or 0: not reviewed since the last miss. */
  step?: number;
  /** Next review, in millis. Missing or 0: not scheduled. */
  due?: number;
};

/** users/{uid}/misses/{lessonId} */
export type MissDoc = { lessonId: string; lessonName: string; items: Record<string, MissItem> };

export type MissRow = MissItem & { lessonId: string; lessonName: string; sentenceId: number };

/** Sentences with the most misses across lessons; ties go to the latest miss. Lessons not in `live` are left out. */
export function topMisses(docs: MissDoc[], live: ReadonlySet<string> | null, limit: number): MissRow[] {
  const rows: MissRow[] = [];
  for (const d of docs) {
    if (live && !live.has(d.lessonId)) continue;
    for (const [id, item] of Object.entries(d.items ?? {})) {
      if (!item || !(item.n > 0)) continue;
      rows.push({ ...item, lessonId: d.lessonId, lessonName: d.lessonName, sentenceId: Number(id) });
    }
  }
  return rows.sort((a, b) => b.n - a.n || b.at - a.at).slice(0, limit);
}

/** The target word holding letter `li` (letters only, spaces not counted), or null past the end. */
export function wordAtLetter(targetNorm: string, li: number): string | null {
  let start = 0;
  for (const w of targetNorm.split(' ')) {
    if (li < start + w.length) return li >= start ? w : null;
    start += w.length;
  }
  return null;
}
