// noda - Write: turns a check into cards (one sentence each), judges a fixed sentence
// and puts the piece back together. Pure, no AI.
import type { CardResult, Outcome, Span, WriteCheck, WriteGap, WriteMark } from './types';

export type Card = { sentence: Span; text: string; marks: WriteMark[]; gaps: WriteGap[] };

/** One card per sentence with a mark or a [bracket], in reading order. */
export function buildCards(first: string, check: WriteCheck): Card[] {
  const cards = new Map<number, Card>();
  const cardFor = (s: Span) => {
    const card = cards.get(s.start) ?? { sentence: s, text: first.slice(s.start, s.end), marks: [], gaps: [] };
    cards.set(s.start, card);
    return card;
  };
  for (const m of check.marks) cardFor(m.sentence).marks.push(m);
  for (const g of check.gaps) cardFor(g.sentence).gaps.push(g);
  for (const c of cards.values()) c.marks.sort((a, b) => a.at.start - b.at.start);
  return [...cards.values()].sort((a, b) => a.sentence.start - b.sentence.start);
}

/** The sentence cut into plain and marked pieces, for the grey background. */
export function markedPieces(card: Card): { text: string; marked: boolean }[] {
  const out: { text: string; marked: boolean }[] = [];
  let from = 0;
  for (const m of card.marks) {
    const start = m.at.start - card.sentence.start;
    const end = m.at.end - card.sentence.start;
    if (start > from) out.push({ text: card.text.slice(from, start), marked: false });
    out.push({ text: card.text.slice(start, end), marked: true });
    from = end;
  }
  if (from < card.text.length) out.push({ text: card.text.slice(from), marked: false });
  return out;
}

/** The sentence with every answer in place. Brackets stay: only the learner fills them. */
export function answerFor(card: Card): string {
  let out = '';
  let from = 0;
  for (const m of card.marks) {
    out += card.text.slice(from, m.at.start - card.sentence.start) + m.right;
    from = m.at.end - card.sentence.start;
  }
  out += card.text.slice(from);
  // A removed word leaves two spaces, or one before a dot.
  return out.replace(/ {2,}/g, ' ').replace(/ ([.,!?;:])/g, '$1').trim();
}

/** A wrong part this long is said again in new words, so the box opens without it. */
const LONG_PART = 3;

export type Opening = { text: string; caret: number | null };

/**
 * What the box holds at the start. One long wrong part is taken out, with the caret in its
 * place. A small slip inside a long quote ("going to solo trip"), or more than one mark,
 * stays: retyping good words teaches nothing, and a sentence full of holes is hard to read.
 */
export function openingText(card: Card): Opening {
  const whole = { text: card.text, caret: null };
  if (card.marks.length !== 1 || card.gaps.length > 0) return whole;
  const [m] = card.marks;
  const start = m.at.start - card.sentence.start;
  const end = m.at.end - card.sentence.start;
  const words = (s: string) => (longForms(s).toLowerCase().match(TOKEN) ?? []).filter(isWord);
  const quote = words(card.text.slice(start, end));
  const right = words(m.right);
  const lost = quote.filter((w) => !right.includes(w)).length;
  if (quote.length < LONG_PART || right.length === 0 || lost < 2) return whole;
  const before = card.text.slice(0, start).trimEnd();
  // The sign that ends the sentence stays, also when it was marked with the words.
  const sign = /[.!?]+$/.exec(card.text.slice(start, end))?.[0] ?? '';
  const after = sign + card.text.slice(end).trimStart();
  const left = before ? `${before} ` : '';
  const tail = after && !/^[.,!?;:]/.test(after) ? ` ${after}` : after;
  return { text: left + tail, caret: left.length };
}

const TOKEN = /[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*|[^\s\p{L}\p{N}]/gu;
/** "I'm" and "I am" are the same answer. 'd stays: it is had or would. */
const longForms = (s: string) =>
  s
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\b(can)(?:'t|not)\b/gi, '$1 not')
    .replace(/\b(w)on't\b/gi, '$1ill not')
    .replace(/n't\b/gi, ' not')
    .replace(/'m\b/gi, ' am')
    .replace(/'re\b/gi, ' are')
    .replace(/'ve\b/gi, ' have')
    .replace(/'ll\b/gi, ' will')
    .replace(/\b(it|that|he|she|there|here|what|who|where|how)'s\b/gi, '$1 is');
const isWord = (t: string) => /[\p{L}\p{N}]/u.test(t);

/** Tokens for one mark: signs and capitals count only when they are what was wrong. */
function tokenizer(quote: string, right: string) {
  const short = (s: string) => s.replace(/[\u2018\u2019]/g, "'");
  // When the short form itself was the mistake, it must stay visible.
  const form = longForms(quote).toLowerCase() === longForms(right).toLowerCase() && short(quote).toLowerCase() !== short(right).toLowerCase() ? short : longForms;
  const all = (s: string) => form(s).match(TOKEN) ?? [];
  const lower = (s: string) => all(s).filter(isWord).join(' ').toLowerCase();
  const sameWords = lower(quote) === lower(right);
  const sameSigns = all(quote).filter((t) => !isWord(t)).join(' ') === all(right).filter((t) => !isWord(t)).join(' ');
  return (s: string) => {
    let t: string[] = all(s);
    if (!sameWords || sameSigns) t = t.filter(isWord);
    return sameWords && sameSigns ? t : t.map((x) => x.toLowerCase());
  };
}

function has(tokens: string[], run: string[]): boolean {
  if (run.length === 0) return false;
  for (let i = 0; i + run.length <= tokens.length; i++) if (run.every((t, k) => tokens[i + k] === t)) return true;
  return false;
}

/** True when `middle` sits in `tokens` next to the word before or after it. */
function placed(tokens: string[], before: string[], middle: string[], after: string[]): boolean {
  const prev = before.slice(-1);
  const next = after.slice(0, 1);
  // Nothing in the middle (a removed word): both neighbours must touch.
  if (middle.length === 0) {
    if (prev.length && next.length) return has(tokens, [...prev, ...next]);
    return prev.length ? tokens.at(-1) === prev[0] : tokens[0] === next[0];
  }
  if (prev.length === 0 && next.length === 0) return tokens.length === middle.length && has(tokens, middle);
  return tokens.some((_, i) => {
    if (!middle.every((t, k) => tokens[i + k] === t)) return false;
    const end = i + middle.length;
    const left = i > 0 ? tokens[i - 1] === prev[0] : prev.length === 0;
    const right = end < tokens.length ? tokens[end] === next[0] : next.length === 0;
    // One side may be written another way, but a word pushed in between ("discussed on the plan") is a new mistake.
    const pushedIn = (!left && prev.length > 0 && tokens[i - 2] === prev[0]) || (!right && next.length > 0 && tokens[end + 1] === next[0]);
    return (left || right) && !pushedIn;
  });
}

export type Verdict = 'right' | 'other' | 'same';

/**
 * Looks only at the place of one mark. right: the answer is there. same: the mistake
 * is still there. other: changed in another way, which may be fine too.
 */
export function judgeMark(card: Card, mark: WriteMark, edited: string): Verdict {
  const quote = card.text.slice(mark.at.start - card.sentence.start, mark.at.end - card.sentence.start);
  const tok = tokenizer(quote, mark.right);
  const now = tok(edited);
  const start = mark.at.start - card.sentence.start;
  const end = mark.at.end - card.sentence.start;
  const before = card.text.slice(0, start);
  const after = card.text.slice(end);
  // The words around it, as written or as corrected by the other marks of this sentence.
  const fixed = (part: WriteMark[]) => ({ marks: part, sentence: card.sentence, gaps: [], text: card.text }) as Card;
  const beforeFixed = answerFor({ ...fixed(card.marks.filter((m) => m.at.end <= mark.at.start)), text: before });
  const rest = card.marks.filter((m) => m.at.start >= mark.at.end);
  const shift = card.sentence.start + end;
  const afterFixed = answerFor({ marks: rest, gaps: [], text: after, sentence: { start: shift, end: card.sentence.end } });
  const around = [
    [before, after],
    [beforeFixed, afterFixed],
    [before, afterFixed],
    [beforeFixed, after],
  ].map(([b, a]) => [tok(b), tok(a)] as const);
  const right = tok(mark.right);
  const wrong = tok(quote);
  // The wrong words can hold the right ones ("the the plan"), so both are looked for.
  const stillWrong = wrong.length > 0 && around.some(([b, a]) => has(now, [...b.slice(-1), ...wrong, ...a.slice(0, 1)]));
  if (stillWrong) return 'same';
  return around.some(([b, a]) => placed(now, b, right, a)) ? 'right' : 'other';
}

export const judgeCard = (card: Card, edited: string): Verdict[] => card.marks.map((m) => judgeMark(card, m, edited));

/** A [bracket] of this card is still in the sentence. */
export const gapLeft = (card: Card, edited: string) => {
  const key = (s: string) => s.normalize('NFC').replace(/\s+/g, ' ').toLowerCase();
  return card.gaps.some((g) => key(edited).replace(/\[ /g, '[').replace(/ \]/g, ']').includes(`[${key(g.vi)}]`));
};

/** Sentences with their place and their plain words. */
function sentencesOf(s: string) {
  return [...s.matchAll(/[^\n]+?(?:[.!?]+["')\]]*(?=\s|$)|(?=\n|$))/g)]
    .map((m) => ({ start: m.index, end: m.index + m[0].length, words: (longForms(m[0]).toLowerCase().match(TOKEN) ?? []).filter(isWord).join(' ') }))
    .filter((x) => x.words);
}

/**
 * A fixed sentence without the neighbours typed along with it. The box asks for one sentence,
 * but writing the whole text again is natural, and `assemble` puts the neighbours back.
 */
export function onlyThisSentence(fixed: string, before: string, after: string): string {
  const parts = sentencesOf(fixed);
  const prev = sentencesOf(before);
  const next = sentencesOf(after);
  const same = (a: { words: string }[], b: { words: string }[]) => a.every((x, i) => x.words === b[i].words);
  let from = 0;
  let to = parts.length;
  for (let n = Math.min(to - 1, next.length); n > 0; n--) {
    if (same(parts.slice(to - n), next.slice(0, n))) {
      to -= n;
      break;
    }
  }
  for (let n = Math.min(to - 1, prev.length); n > 0; n--) {
    if (same(parts.slice(0, n), prev.slice(-n))) {
      from = n;
      break;
    }
  }
  return from === 0 && to === parts.length ? fixed : fixed.slice(parts[from].start, parts[to - 1].end).trim();
}

const plainWords = (s: string) => (longForms(s).toLowerCase().match(TOKEN) ?? []).filter(isWord).join(' ');
/** The same words in the same order, whatever the signs and capitals. */
export const sameWords = (a: string, b: string) => plainWords(a) === plainWords(b);

/** A sentence fixed in the learner's own way, with what is still wrong in it. */
export const ownCard = (text: string, marks: readonly WriteMark[]): Card => ({
  sentence: { start: 0, end: text.length },
  text,
  marks: [...marks].sort((a, b) => a.at.start - b.at.start),
  gaps: [],
});

const WORST: Outcome[] = ['self', 'kept', 'memory', 'shown', 'skipped'];
/** The first marks after a second round: what was right stays, the rest ends as that round did. */
export function outcomesAfter(first: readonly Verdict[], second: readonly Outcome[]): Outcome[] {
  const worst = WORST[Math.max(0, ...second.map((o) => WORST.indexOf(o)))];
  return first.map((v) => (v === 'right' ? 'self' : worst));
}

/** Written from memory, the last dot is often forgotten: the next sentence must not run into it. */
function withEnd(fixed: string, was: string): string {
  const sign = /[.!?]+(?=["')\]]*$)/.exec(was.trim())?.[0];
  return sign && /[\p{L}\p{N}]$/u.test(fixed) ? fixed + sign : fixed;
}

/** The piece with every finished card in place. */
export function assemble(first: string, cards: Card[], results: readonly CardResult[]): string {
  let out = '';
  let from = 0;
  cards.forEach((c, i) => {
    const r = results[i];
    if (!r) return;
    out += first.slice(from, c.sentence.start);
    // The neighbours as first written, or as already fixed in the cards before.
    const alone = onlyThisSentence(r.text, first.slice(0, c.sentence.start), first.slice(c.sentence.end));
    out += withEnd(onlyThisSentence(alone, out, ''), c.text);
    from = c.sentence.end;
  });
  return out + first.slice(from);
}

export type Score = { marks: number; self: number; needed: number };

/** `needed`: marks where the answer had to be shown, or that were left as they were. */
export function scoreOf(results: readonly CardResult[] | undefined): Score {
  const all: Outcome[] = (results ?? []).flatMap((r) => r.outcomes);
  return {
    marks: all.length,
    self: all.filter((o) => o === 'self').length,
    needed: all.filter((o) => o === 'memory' || o === 'shown' || o === 'skipped').length,
  };
}

/** Words on each side of a mistake, so it makes sense alone. */
const AROUND = 2;

/** The marks as fixes for the mistake bank: a few words each, with only that one mistake in them. */
export function marksToFixes(first: string, check: WriteCheck, results: readonly CardResult[]): { pattern: string; wrong: string; right: string; why: string }[] {
  return buildCards(first, check).flatMap((card, c) =>
    card.marks.flatMap((m, i) => {
      // Said in another way: maybe it was no mistake.
      if (results[c]?.outcomes[i] === 'kept') return [];
      const start = m.at.start - card.sentence.start;
      const end = m.at.end - card.sentence.start;
      const before = answerFor({ ...card, marks: card.marks.slice(0, i), text: card.text.slice(0, start) });
      const after = answerFor({ marks: card.marks.slice(i + 1), gaps: [], text: card.text.slice(end), sentence: { start: m.at.end, end: card.sentence.end } });
      // A [bracket] is not English: the words stop there.
      const left = before.split(/[[\]]/).at(-1)!.trim().split(/\s+/).filter(Boolean).slice(-AROUND);
      const right = after.split('[')[0].trim().split(/\s+/).filter(Boolean).slice(0, AROUND);
      const join = (middle: string) => [...left, middle, ...right].filter(Boolean).join(' ').replace(/ ([.,!?;:])/g, '$1');
      return [{ pattern: m.pattern, wrong: join(card.text.slice(start, end)), right: join(m.right), why: m.why }];
    }),
  );
}
