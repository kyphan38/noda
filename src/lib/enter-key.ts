// noda - what Enter does when focus is not in a text field (no React, no DOM).
import type { AppMode } from '@/types';

export type EnterAction = 'shadowing-next' | 'dictation-next' | 'dictation-focus' | null;

/**
 * Shadowing: next line. Dictation: next line once the active line is done, else back to its
 * input. Focus leaves the line's input when the learner clicks Play, the bar or the video,
 * and Enter must still work then.
 */
export function enterAction(mode: AppMode, hasActiveLine: boolean, activeLineDone: boolean): EnterAction {
  if (mode === 'shadowing') return 'shadowing-next';
  if (mode !== 'dictation' || !hasActiveLine) return null;
  return activeLineDone ? 'dictation-next' : 'dictation-focus';
}
