// noda - what Enter does when focus is not in a text field (no React, no DOM).
import type { AppMode } from '@/types';

export type EnterAction = 'next' | 'dictation-focus' | null;

/**
 * Next line wherever the sound waits after each line. Dictation: only once the active line is
 * done, else back to its input. Focus leaves the line's input when the learner clicks Play, the
 * bar or the video, and Enter must still work then.
 */
export function enterAction(mode: AppMode, lineByLine: boolean, hasActiveLine: boolean, activeLineDone: boolean): EnterAction {
  if (!lineByLine) return null;
  if (mode !== 'dictation') return 'next';
  if (!hasActiveLine) return null;
  return activeLineDone ? 'next' : 'dictation-focus';
}
