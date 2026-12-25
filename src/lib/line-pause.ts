// noda - With pauses (N10): how long to stay silent after a sentence. Pure.

/** Extra time on top of the sentence length, to start speaking. */
export const LINE_PAUSE_EXTRA_MS = 1_000;
/** A very long cue would leave a long silence; cap it. */
export const LINE_PAUSE_MAX_MS = 15_000;

export function linePauseMs(sentence: { start: number; end: number }): number {
  const length = Math.max(0, (sentence.end - sentence.start) * 1000);
  return Math.min(LINE_PAUSE_MAX_MS, Math.round(length) + LINE_PAUSE_EXTRA_MS);
}
