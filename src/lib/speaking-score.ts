// noda - Scores a saved speaking check with today's rules, so old and new scores compare. Pure.
// Same rules as functions/src/lib/speakingScore.ts (tested together): change both.

import type { SpeakingAttempt, SpeakingBand } from '@/types';

const ISSUE_WEIGHT = { mispronounced: 2, missing: 3 } as const;
const WEIGHTS = { words: 0.6, delivery: 0.4 };
const PACE_PENALTY = 0.15;
const MIN_WORDS = 25;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

function paceScore(learnerSeconds: number, referenceSeconds: number): number {
  if (!(learnerSeconds > 0) || !(referenceSeconds > 0)) return 0;
  const r = learnerSeconds / referenceSeconds;
  if (r >= 0.7 && r <= 1.3) return 1;
  if (r < 0.7) return clamp01((r - 0.5) / (0.7 - 0.5));
  return clamp01((2 - r) / (2 - 1.3));
}

const bandFor = (score: number): SpeakingBand => (score >= 88 ? 'great' : score >= 75 ? 'good' : 'practice');

/** Every word is missing: another text, or no reading at all. */
export const nothingSaid = ({ referenceText, wordIssues }: Pick<SpeakingAttempt, 'referenceText' | 'wordIssues'>): boolean =>
  wordIssues.filter((i) => i.kind === 'missing').length >= referenceText.split(/\s+/).filter(Boolean).length;

type Scored = Pick<SpeakingAttempt, 'referenceText' | 'wordIssues' | 'criteria' | 'learnerSeconds' | 'referenceSeconds' | 'score' | 'band' | 'parts'>;

/** The attempt with its score, band and parts worked out again from the saved labels. */
export function rescore<T extends Scored>(attempt: T): T {
  const wordCount = attempt.referenceText.split(/\s+/).filter(Boolean).length;
  const lost = attempt.wordIssues.reduce((sum, i) => sum + ISSUE_WEIGHT[i.kind], 0);
  const silent = nothingSaid(attempt);
  const words = !silent ? clamp01(1 - lost / Math.max(wordCount, MIN_WORDS)) : 0;
  const delivery = silent ? 0 : clamp01(((attempt.criteria.stress + attempt.criteria.intonation) / 2 - 1) / 4);
  const pace = paceScore(attempt.learnerSeconds, attempt.referenceSeconds);
  const said = WEIGHTS.words * words + WEIGHTS.delivery * delivery;
  const score = Math.round(100 * said * (1 - PACE_PENALTY * (1 - pace)));
  return { ...attempt, score, band: bandFor(score), parts: { ...attempt.parts, words, delivery, pace } };
}

/** What to say about the speed, or null when it is fine. */
export function paceNote({ learnerSeconds, referenceSeconds }: Pick<SpeakingAttempt, 'learnerSeconds' | 'referenceSeconds'>): string | null {
  if (!(learnerSeconds > 0) || !(referenceSeconds > 0)) return null;
  const r = learnerSeconds / referenceSeconds;
  if (r < 0.7) return 'too fast';
  if (r > 1.6) return 'too slow';
  return r > 1.3 ? 'a bit slow' : null;
}
