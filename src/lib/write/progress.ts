// noda - Write: what a finished piece says about the next one. Pure.
import { buildCards, scoreOf } from './marks';
import { joinParts } from './prompts';
import { countWords, PARTS, type Span, type WriteHelp, type Writing } from './types';

/** A piece under this many words is written again whole; a longer one only in its worst paragraph. */
export const SHORT_WORDS = 80;
/** A paragraph shorter than this is not worth a round of its own. */
const PART_MIN_WORDS = 15;
/** One or two slips are not worth a second round. */
const MIN_NEEDED = 2;

/** Paragraphs of the text: parts with an empty line between them. */
export function paragraphs(text: string): Span[] {
  const out: Span[] = [];
  for (const m of text.matchAll(/[^\n]+(?:\n(?!\s*\n)[^\n]+)*/g)) if (m[0].trim()) out.push({ start: m.index, end: m.index + m[0].length });
  return out;
}

/** What to offer as `Write it again`: the whole piece, one paragraph, or nothing. */
export function redoOffer(w: Writing): { part?: number } | null {
  if (w.kind === 'own' || !w.first || !w.check || w.redoOf) return null;
  const { marks, needed } = scoreOf(w.results);
  if (needed < MIN_NEEDED || needed * 2 < marks) return null;
  if (countWords(w.first) < SHORT_WORDS) return {};
  const parts = paragraphs(w.first);
  if (parts.length < 2) return {};
  const hits = parts.map((p) => w.check!.marks.filter((m) => m.at.start >= p.start && m.at.start < p.end).length);
  const part = hits.indexOf(Math.max(...hits));
  // A tiny paragraph could not be checked on its own.
  return countWords(w.first.slice(parts[part].start, parts[part].end)) >= PART_MIN_WORDS ? { part } : null;
}

const wordsOf = (s: string) => s.toLowerCase().replace(/[\u2018\u2019]/g, "'").match(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*/gu) ?? [];

/** Percent of words in the last version that did not come from an answer or a suggestion. */
export function ownWords(w: Writing): number {
  const last = wordsOf(w.text);
  if (!w.check || !w.first || last.length === 0) return 100;
  const mine = new Set(wordsOf(w.first));
  const given = new Set<string>();
  const add = (s: string) => wordsOf(s).forEach((x) => given.add(x));
  buildCards(w.first, w.check).forEach((c, i) => {
    c.gaps.forEach((g) => add(g.en));
    const r = w.results?.[i];
    // A mark fixed alone is your own word, even when it is the same as the answer.
    c.marks.forEach((m, k) => {
      const o = r?.outcomes[k];
      if (o !== 'self') add(m.right);
      else wordsOf(m.right).forEach((x) => mine.add(x));
    });
  });
  w.check.polish.forEach((p) => add(p.better));
  return Math.round((100 * last.filter((x) => mine.has(x) || !given.has(x)).length) / last.length);
}

/** Pieces in a row that must be easy (or hard) before another help level is offered. */
/** On level 1 a piece is one or two sentences, so it takes two whole tasks. */
const easyPieces = (help: WriteHelp) => (help === 1 ? 2 * PARTS : 3);
const EASY_SHARE = 0.7;
const HARD = { pieces: 2, share: 0.4 };

/** A level to offer, never to switch to alone. Counts only pieces written at the level of now. */
export function helpOffer(pieces: readonly Writing[], help: WriteHelp): WriteHelp | null {
  const shares = pieces
    .filter((w) => w.status === 'done' && w.kind !== 'own' && !w.redoOf)
    .sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
  // Stop at the last piece from another level: older ones say nothing about this one.
  const same = shares.slice(0, shares.findIndex((w) => w.help !== help) >= 0 ? shares.findIndex((w) => w.help !== help) : undefined);
  const share = (w: Writing) => {
    const s = scoreOf(w.results);
    return s.marks === 0 ? 1 : s.self / s.marks;
  };
  const need = easyPieces(help);
  if (help < 4 && same.length >= need && same.slice(0, need).every((w) => share(w) >= EASY_SHARE)) return (help + 1) as WriteHelp;
  if (help > 1 && same.length >= HARD.pieces && same.slice(0, HARD.pieces).every((w) => share(w) < HARD.share)) return (help - 1) as WriteHelp;
  return null;
}

/** The newest piece of a task, whatever its state. */
const newestOf = (pieces: readonly Writing[], promptId: string) =>
  pieces.filter((w) => w.promptId === promptId).sort((a, b) => b.createdAt - a.createdAt)[0] as Writing | undefined;

/** The small part that comes after a finished one; null when it was the last, or not a small part. */
export function partAfter(w: Writing | undefined): { step: number; prior: string } | null {
  if (!w || w.status !== 'done' || w.step === undefined || w.step + 1 >= PARTS) return null;
  return { step: w.step + 1, prior: withPrior(w) };
}

/** The whole text so far: the parts before this one, then this one. */
export const withPrior = (w: Pick<Writing, 'prior' | 'text' | 'channel'>) => joinParts([w.prior ?? '', w.text], w.channel);

/** Every piece of the same text: for small parts all of them, from its first part to the next first part. */
export function sameText(w: Writing, pieces: readonly Writing[]): Writing[] {
  if (w.step === undefined) return [w];
  const parts = pieces.filter((x) => x.id !== w.id && x.promptId === w.promptId && x.step !== undefined);
  const starts = [w, ...parts].filter((x) => x.step === 0 && !x.redoOf).map((x) => x.createdAt);
  const from = Math.max(-Infinity, ...starts.filter((t) => t <= w.createdAt));
  const to = Math.min(Infinity, ...starts.filter((t) => t > w.createdAt));
  return [w, ...parts.filter((x) => x.createdAt >= from && x.createdAt < to)];
}

/** Tasks whose next small part waits: finished pieces, newest first. */
export function waitingParts(pieces: readonly Writing[]): Writing[] {
  const ids = [...new Set(pieces.map((w) => w.promptId))].filter((id): id is string => !!id);
  return ids.map((id) => newestOf(pieces, id)!).filter((w) => partAfter(w)).sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Finished texts: of a task written in small parts, only the last part (it shows them all). */
export function finishedPieces(pieces: readonly Writing[]): Writing[] {
  return pieces.filter((w) => w.status === 'done' && (w.step === undefined || w.step === PARTS - 1));
}

const RANK = { draft: 0, checked: 1, done: 2 } as const;

/** A piece with a check is past the draft, whatever an older save says. */
export const settle = (w: Writing): Writing => (w.check && w.status === 'draft' ? { ...w, status: 'checked' } : w);

/** The copy on this device and the saved one: the further one wins, then the newer one. */
export function pickNewer(local: Writing | undefined, saved: Writing | undefined): Writing | undefined {
  if (!local || !saved) return local ?? saved;
  const [a, b] = [settle(local), settle(saved)];
  const localWins = RANK[a.status] !== RANK[b.status] ? RANK[a.status] > RANK[b.status] : a.updatedAt > b.updatedAt;
  return localWins ? { ...b, ...a } : { ...a, ...b };
}
