// noda - The result of one go through a lesson's dictation: misses and wrong words per line. Pure.
// Saved with the lesson's progress. Reset starts a new one.

/** One line, first try only: writing a finished line again does not change it. */
export type LineRun = {
  /** Mistakes and hints. 0 when done: right at the first try. */
  n: number;
  /** Word -> what was typed in its place at the first mistake; '' for a hint only. */
  words: Record<string, string>;
  /** Typed in Gaps, which is easier than the whole line. */
  gaps?: true;
  done?: true;
  /** Done before results were kept, then written again: its first try is not known. */
  old?: true;
};

export type DictationRun = {
  lines: Record<number, LineRun>;
  /** The lesson was done before: its lines are known, so they stay out of the daily counts. */
  again?: true;
};

export const emptyRun = (): DictationRun => ({ lines: {} });

const line = (run: DictationRun, id: number): LineRun => run.lines[id] ?? { n: 0, words: {} };
const put = (run: DictationRun, id: number, next: LineRun): DictationRun => ({ ...run, lines: { ...run.lines, [id]: next } });

/** Own keys only: "constructor" is also a word, and a plain lookup would find a function. */
const typedFor = (l: LineRun, word: string): string | undefined =>
  Object.prototype.hasOwnProperty.call(l.words, word) ? l.words[word] : undefined;

/** A mistake or a hint on `word`. */
export function addRunMiss(run: DictationRun, id: number, word: string): DictationRun {
  const l = line(run, id);
  if (l.done) return run;
  return put(run, id, { ...l, n: l.n + 1, words: { ...l.words, [word]: typedFor(l, word) ?? '' } });
}

/** Keeps what was typed for a wrong word. It grows while the learner goes on; a later try does not replace it. */
export function addRunAttempt(run: DictationRun, id: number, word: string, typed: string): DictationRun {
  const l = line(run, id);
  const old = typedFor(l, word);
  if (l.done || old === undefined || typed === old || !typed.startsWith(old)) return run;
  return put(run, id, { ...l, words: { ...l.words, [word]: typed } });
}

/** The line is right. The same run when it was already done. */
export function finishRunLine(run: DictationRun, id: number, gaps: boolean): DictationRun {
  const l = line(run, id);
  return l.done ? run : put(run, id, { ...l, ...(gaps ? { gaps: true as const } : {}), done: true });
}

/** Before writing a finished line again: one without a result must not count as a first try. */
export function keepOldLine(run: DictationRun, id: number): DictationRun {
  return run.lines[id]?.done ? run : put(run, id, { n: 0, words: {}, done: true, old: true });
}

/** The run after Reset: empty, and marked when some lines were already done. */
export function resetRun(run: DictationRun, hadDone: boolean): DictationRun {
  return run.again || hadDone ? { lines: {}, again: true } : emptyRun();
}
