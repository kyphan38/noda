// noda - Finding a kept word in a text. Pure.
// `usesForm` is a copy of the one in functions/src/lib/wordSet.ts (functions/ is a separate
// package). A test runs both on the same cases.
const tokens = (s: string) => s.toLowerCase().replace(/[\u2018\u2019]/g, "'").match(/[\p{L}\p{N}]+(?:['-][\p{L}\p{N}]+)*/gu) ?? [];

/** Words that may stand inside a phrase: "wrap this up" is "wrap up". */
const MAX_BETWEEN = 2;

export function usesForm(text: string, forms: readonly string[]): boolean {
  const all = tokens(text);
  return forms.some((f) => {
    const want = tokens(f);
    if (want.length === 0) return false;
    return all.some((_, start) => {
      let at = start;
      for (let i = 0; i < want.length; i++) {
        const limit = i === 0 ? at : Math.min(at + MAX_BETWEEN, all.length - 1);
        let hit = -1;
        for (let k = at; k <= limit && hit < 0; k++) if (all[k] === want[i]) hit = k;
        if (hit < 0) return false;
        at = hit + 1;
      }
      return true;
    });
  });
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export type Blank = { before: string; answer: string; after: string };

/** The text with the word cut out, or null when it is not there in one piece. */
export function blankOut(text: string, forms: readonly string[]): Blank | null {
  // The longest form first: "ran into an issue" before "ran".
  for (const f of [...forms].sort((a, b) => b.length - a.length)) {
    const body = escape(f.trim()).replace(/['\u2018\u2019]/g, "['\u2018\u2019]").replace(/\s+/g, '\\s+');
    const m = body && new RegExp(`(?<![\\p{L}\\p{N}])${body}(?![\\p{L}\\p{N}])`, 'iu').exec(text);
    if (m) return { before: text.slice(0, m.index), answer: m[0], after: text.slice(m.index + m[0].length) };
  }
  return null;
}

/** The sentence of a text that holds the word. */
export const sentenceWith = (text: string, forms: readonly string[]): string | null =>
  (text.match(/[^.!?\n]+[.!?]*/g) ?? []).map((s) => s.trim()).find((s) => usesForm(s, forms)) ?? null;

export const isTyped = (typed: string, answers: readonly string[]) => {
  const key = (s: string) => tokens(s).join(' ');
  return key(typed) !== '' && answers.some((a) => key(a) === key(typed));
};

/** One word, one entry: the Firestore id. Empty when nothing is left. */
export const wordId = (word: string) =>
  word.normalize('NFKD').toLowerCase().replace(/[\u2018\u2019']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');
