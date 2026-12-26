// noda - Write: what a finished text has to teach, in a few short lines. Pure, no AI.
import { buildCards, marksToFixes, sameWords } from './marks';
import type { Writing } from './types';

/** More than this is a list nobody reads again. */
const MAX_FIXES = 8;

export type Remember = {
  fixes: { wrong: string; right: string; why: string }[];
  words: { en: string; vi: string }[];
  /** Correct sentences that people often say in another way. */
  better: { mine: string; better: string }[];
};

/** `parts`: every finished part of one text. Mistakes that needed the answer come first. */
export function toRemember(parts: readonly Writing[]): Remember {
  const checked = parts.filter((w) => w.first && w.check).sort((a, b) => (a.step ?? 0) - (b.step ?? 0) || a.createdAt - b.createdAt);
  const fixes = checked.flatMap((w) => {
    // `marksToFixes` leaves out the marks that were kept, so their ends are left out here too.
    const ends = buildCards(w.first!, w.check!).flatMap((c, i) => c.marks.map((_, k) => w.results?.[i]?.outcomes[k])).filter((o) => o !== 'kept');
    return marksToFixes(w.first!, w.check!, w.results ?? []).map((f, i) => ({ wrong: f.wrong, right: f.right, why: f.why, alone: ends[i] === 'self' }));
  });
  const once = <T>(list: T[], same: (a: T, b: T) => boolean) => list.filter((x, i) => list.findIndex((y) => same(x, y)) === i);
  return {
    fixes: once(fixes, (a, b) => a.wrong === b.wrong && a.right === b.right)
      .sort((a, b) => Number(a.alone) - Number(b.alone))
      .slice(0, MAX_FIXES)
      .map(({ wrong, right, why }) => ({ wrong, right, why })),
    words: once(checked.flatMap((w) => w.check!.gaps.map(({ en, vi }) => ({ en, vi }))), (a, b) => sameWords(a.en, b.en)),
    better: checked.flatMap((w) => w.check!.polish.map((p) => ({ mine: w.first!.slice(p.sentence.start, p.sentence.end), better: p.better }))),
  };
}
