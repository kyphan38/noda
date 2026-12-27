// noda - What each row of the Today page suggests. Pure.
import { buildItemSearchString } from './item-url';
import { TALK_PRESETS, type TalkPreset } from './talk/presets';
import { isReopenable } from './talk/session';
import type { TalkSession, TalkTopic } from './talk/types';
import { partAfter, waitingParts } from './write/progress';
import { WRITE_GROUPS, WRITE_PROMPTS } from './write/prompts';
import { titleOf } from './write/title';
import type { Writing } from './write/types';

/** `going`: started before, so the button says Continue. */
export type Suggestion = { text: string; href: string; going?: true };

type LessonLike = { id: string; name: string; isTrashed?: boolean; lastAccessed: number; totalSentences: number; dictationDone?: number; shadowingDone?: number };

const isFinished = (l: LessonLike) => l.totalSentences > 0 && (l.dictationDone ?? 0) >= l.totalSentences && (l.shadowingDone ?? 0) >= l.totalSentences;

/** The lesson opened last that is not finished; with none, the library. */
export function suggestLesson(lessons: readonly LessonLike[]): Suggestion {
  const open = lessons.filter((l) => !l.isTrashed && !isFinished(l)).sort((a, b) => b.lastAccessed - a.lastAccessed)[0];
  if (open) return { text: open.name, href: `/?${buildItemSearchString(open)}`, ...((open.dictationDone || open.shadowingDone) && { going: true as const }) };
  return { text: lessons.some((l) => !l.isTrashed) ? 'Pick a lesson' : 'Add your first lesson', href: '/?view=listen' };
}

const topicHref = (id: string) => `/talk/?topic=${encodeURIComponent(id)}`;

/**
 * A talk left halfway; else the saved topic talked about longest ago (never counts as
 * oldest); else a built-in topic that changes each day.
 */
export function pickTalk(topics: readonly TalkTopic[], sessions: readonly TalkSession[], now: number): { topic: TalkTopic; going: boolean } | { preset: TalkPreset } {
  const byId = new Map(topics.map((t) => [t.id, t]));
  const halfway = sessions
    .filter((s) => s.turns.length > 0 && !s.endedAt && isReopenable(s, now) && byId.has(s.topicId))
    .sort((a, b) => b.startedAt - a.startedAt)[0];
  if (halfway) return { topic: byId.get(halfway.topicId)!, going: true };
  const last = new Map<string, number>();
  for (const s of sessions) if (s.turns.length > 0) last.set(s.topicId, Math.max(last.get(s.topicId) ?? 0, s.startedAt));
  const oldest = [...topics].sort((a, b) => (last.get(a.id) ?? 0) - (last.get(b.id) ?? 0))[0];
  if (oldest) return { topic: oldest, going: false };
  return { preset: TALK_PRESETS[Math.floor(now / 86_400_000) % TALK_PRESETS.length] };
}

export function suggestTalk(topics: readonly TalkTopic[], sessions: readonly TalkSession[], now: number): Suggestion {
  const pick = pickTalk(topics, sessions, now);
  if ('preset' in pick) return { text: pick.preset.title, href: `/talk/#preset=${pick.preset.id}` };
  return { text: pick.topic.title, href: topicHref(pick.topic.id), ...(pick.going && { going: true as const }) };
}

/** A piece left halfway; else a task not written yet, from another group each day; every third day is about life, not work. */
export function suggestWriting(pieces: readonly Writing[], now: number): Suggestion {
  const open = pieces.filter((w) => w.status !== 'done').sort((a, b) => b.updatedAt - a.updatedAt)[0];
  if (open) return { text: titleOf(open), href: `/write/?id=${open.id}`, going: true };
  const waiting = waitingParts(pieces)[0];
  if (waiting) return { text: `${titleOf(waiting)}, part ${partAfter(waiting)!.step + 1}`, href: `/write/?prompt=${waiting.promptId}`, going: true };
  const day = Math.floor(now / 86_400_000);
  const written = new Set(pieces.map((w) => w.promptId));
  const fresh = WRITE_PROMPTS.filter((p) => !written.has(p.id));
  const all = fresh.length > 0 ? fresh : WRITE_PROMPTS;
  const side = WRITE_GROUPS.filter((g) => g.side === (day % 3 === 0 ? 'Life' : 'Work'));
  const group = side[(day % 3 === 0 ? day / 3 : day - Math.ceil(day / 3)) % side.length].id;
  const inGroup = all.filter((p) => p.group === group);
  const pick = (inGroup.length > 0 ? inGroup : all)[0];
  return { text: pick.title, href: `/write/?prompt=${pick.id}` };
}

/** "6 lines · 4 words · 4 mistakes", or null when nothing waits. */
export function reviewText(lines: number, words: number, fixes: number): string | null {
  const part = (n: number, one: string) => n > 0 && `${n} ${one}${n === 1 ? '' : 's'}`;
  const parts = [part(lines, 'line'), part(words, 'word'), part(fixes, 'mistake')].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : null;
}

type Waiting = { lines: readonly unknown[]; words: readonly unknown[]; fixes: number };

/** How many things wait for review. */
export const reviewCount = (p: Waiting) => p.lines.length + p.words.length + p.fixes;

/** What they are, to go under that number: with one kind only, its number is not said again. */
export function reviewWhat(p: Waiting): string {
  const text = reviewText(p.lines.length, p.words.length, p.fixes) ?? '';
  return text.includes(' · ') ? text : text.replace(/^\d+ /, '');
}
