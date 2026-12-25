import { taskOf } from './prompts';
import type { Writing } from './types';

/** Name of a piece in a list: its task, or the first words of your own text. */
export function titleOf(w: Pick<Writing, 'promptId' | 'topic' | 'kind' | 'promptText' | 'text'>): string {
  const p = taskOf(w);
  if (p) return p.title;
  if (w.promptText) return w.promptText.split('. ')[0];
  const words = w.text.trim().split(/\s+/).slice(0, 7).join(' ');
  return words || 'My text';
}
