// noda - Pure helpers for lesson naming, generic-name detection, and batching.
import { uniquifyName } from '@/lib/utils';

/** Most items sent in one call. Keep in sync with MAX_NAME_BATCH in functions/src/lib/lessonName.ts. */
export const SUGGEST_LESSON_NAMES_BATCH = 15;
export const MAX_EXCERPT_CHARS = 2400;
export const MIN_EXCERPT_CHARS = 30;

const TIMESTAMP_LINE = /\d{1,2}:\d{2}:\d{2}[.,]\d{3}\s*-->\s*\d{1,2}:\d{2}:\d{2}[.,]\d{3}/;
const VTT_HEADER = /^(WEBVTT|NOTE|STYLE|REGION)\b/i;

const GENERIC_PREFIXES = [
  'new recording',
  'voice memo',
  'screen recording',
  'whatsapp audio',
  'whatsapp video',
  'downloads',
  'download',
  'videos',
  'video',
  'audios',
  'audio',
  'clips',
  'clip',
  'files',
  'file',
  'media',
  'tracks',
  'track',
  'voices',
  'voice',
  'recordings',
  'recording',
  'records',
  'record',
  'memos',
  'memo',
  'untitled',
  'sounds',
  'sound',
  'snaptik',
  'ssstik',
  'saveinsta',
  'tiktok',
  'episode',
  'lesson',
  'sample',
  'test',
  'part',
  'copy',
  'temp',
  'tmp',
  'img',
  'vid',
  'aud',
  'mov',
  'rec',
  'pxl',
  'dji',
  'ep',
];

const SUFFIX_RE = /^(?:[\s._-]|(?:\(\d+\))|(?:copy)|\d+|[0-9a-f]{4,}|(?:20\d{2}|19\d{2})[-_]?\d{2}[-_]?\d{2})*$/i;
const PURE_NUM_DATE_RE = /^[\d\s._:/()+-]+$/;
const RANDOM_TOKEN_RE = /^(?=.*\d)[A-Za-z0-9_-]{8,}$/;

/**
 * True when a lesson name looks like a placeholder or raw download filename
 * (e.g. `Download_9`, `video 2`, `IMG_1234`, `2026-12-29`, `New Recording 3`).
 */
export function isGenericLessonName(name: string): boolean {
  let s = name.trim().toLowerCase();
  if (!s) return true;
  s = s.replace(/\.(mp3|wav|m4a|aac|ogg|flac|mp4|webm|mov|srt)$/i, '').trim();
  if (!s) return true;
  if (PURE_NUM_DATE_RE.test(s)) return true;

  // Strip repeated "copy of " prefix.
  s = s.replace(/^(?:copy\s+of\s+)+/i, '').trim();
  if (!s) return true;

  // Known generic prefix followed only by numbers, dates, hex fragments, "(n)", or "copy".
  for (const prefix of GENERIC_PREFIXES) {
    if (!s.startsWith(prefix)) continue;
    const rest = s.slice(prefix.length);
    if (!rest) return true;
    if (/^[\s._(-]/.test(rest) && SUFFIX_RE.test(rest)) return true;
    if (/^\d/.test(rest) && SUFFIX_RE.test(rest)) return true;
  }

  // Single token with digits and no spaces (e.g. "a1b2c3d4e5f6", "yt_84dYijIpWjQ").
  if (!s.includes(' ') && RANDOM_TOKEN_RE.test(s)) {
    const letters = s.replace(/[^a-z]/g, '');
    const digits = s.replace(/[^0-9]/g, '');
    if (digits.length >= 3 || letters.length <= 4) return true;
  }

  return false;
}

/** Strips SRT/VTT cue numbers, timestamps, headers, and tags; caps at `maxChars`. */
export function extractSrtExcerpt(raw: string, maxChars = MAX_EXCERPT_CHARS): string {
  if (!raw) return '';
  const lines = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const kept: string[] = [];
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (/^\d+$/.test(line)) continue;
    if (TIMESTAMP_LINE.test(line)) continue;
    if (VTT_HEADER.test(line)) continue;
    const cleaned = line
      .replace(/<[^>]+>/g, ' ')
      .replace(/\{\\[^}]+\}/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleaned) kept.push(cleaned);
  }
  const joined = kept.join(' ').replace(/\s+/g, ' ').trim();
  if (joined.length <= maxChars) return joined;
  const sliced = joined.slice(0, maxChars);
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > maxChars * 0.6 ? sliced.slice(0, lastSpace) : sliced).trim();
}

export interface NamingBatchItem {
  id: string;
  audioOnly: boolean;
}

/**
 * Groups lessons with transcripts into batches of SUGGEST_LESSON_NAMES_BATCH,
 * and puts each transcript-less lesson in its own 1-item audio batch so one
 * slow clip cannot fail a whole text batch.
 */
export function chunkLessonsForNaming(
  lessons: readonly { id: string; totalSentences: number }[]
): NamingBatchItem[][] {
  const withText = lessons.filter((l) => l.totalSentences > 0);
  const audioOnly = lessons.filter((l) => l.totalSentences <= 0);
  const batches: NamingBatchItem[][] = [];
  for (let i = 0; i < withText.length; i += SUGGEST_LESSON_NAMES_BATCH) {
    batches.push(
      withText.slice(i, i + SUGGEST_LESSON_NAMES_BATCH).map((l) => ({ id: l.id, audioOnly: false }))
    );
  }
  for (const l of audioOnly) {
    batches.push([{ id: l.id, audioOnly: true }]);
  }
  return batches;
}

/**
 * Computes collision-free final names for bulk renames against untouched lessons
 * and earlier renames in the same batch.
 */
export function resolveUniqueRenames(
  items: readonly { id: string; currentName: string; nextName: string }[],
  allLessons: readonly { id: string; name: string }[]
): Array<{ id: string; name: string }> {
  const pending = items
    .map((it) => ({
      id: it.id,
      currentName: it.currentName.trim(),
      nextName: it.nextName.trim(),
    }))
    .filter((it) => it.nextName.length > 0 && it.nextName !== it.currentName);

  if (pending.length === 0) return [];
  const changingIds = new Set(pending.map((it) => it.id));
  const taken = allLessons.filter((l) => !changingIds.has(l.id)).map((l) => l.name);
  const out: Array<{ id: string; name: string }> = [];

  for (const it of pending) {
    const finalName = uniquifyName(it.nextName, taken);
    taken.push(finalName);
    out.push({ id: it.id, name: finalName });
  }
  return out;
}

/**
 * Recomputes per-row errors for the NewLessonModal batch list so editing or
 * suggesting a row name dynamically clears "Name already in use".
 */
export function revalidateBatchRows<T extends { name: string; media: File; error: string | null }>(
  rows: readonly T[],
  takenExistingNames: readonly string[],
  mediaErrorFn: (file: File) => string | null
): T[] {
  const taken = new Set(takenExistingNames.map((n) => n.trim().toLowerCase()).filter(Boolean));
  return rows.map((row) => {
    const fileError = mediaErrorFn(row.media);
    if (fileError) return { ...row, error: fileError };
    const key = row.name.trim().toLowerCase();
    if (!key) return { ...row, error: 'Name required' };
    if (taken.has(key)) return { ...row, error: 'Name already in use' };
    taken.add(key);
    return { ...row, error: null };
  });
}
