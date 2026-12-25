// How dictation is done: one sentence at a time, only its hard words (gaps), or a part of
// several sentences (N7). Picked in the lesson menu, read by the transcript; kept for one lesson.

export type DictationView = 'sentence' | 'gaps' | 'paragraph';
export const DICTATION_VIEWS: { id: DictationView; label: string }[] = [
  { id: 'sentence', label: 'Sentences' },
  { id: 'gaps', label: 'Gaps' },
  { id: 'paragraph', label: 'Paragraphs' },
];

let current: DictationView = 'sentence';
const listeners = new Set<() => void>();

export const dictationViewStore = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  get: () => current,
  getServer: (): DictationView => 'sentence',
  set(view: DictationView) {
    if (view === current) return;
    current = view;
    listeners.forEach((l) => l());
  },
};
