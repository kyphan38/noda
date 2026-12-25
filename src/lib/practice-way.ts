// noda - How each lesson tab is practised: play straight through, stop after each line, or
// leave a silence to say it (Listen, Shadowing); lines, gaps or paragraphs (Dictation).
// Each tab keeps its own choice, per device.
import type { AppMode } from '@/types';

export type PracticeWay = 'full' | 'lines' | 'pauses' | 'sentence' | 'gaps' | 'paragraph';
type WayItem = { id: PracticeWay; label: string; title: string };

const FULL: WayItem = { id: 'full', label: 'Full', title: 'Plays to the end without a stop' };
const LINES: WayItem = { id: 'lines', label: 'Line by line', title: 'Stops after each line. Next goes on' };

/** The first one is where a tab starts. */
export const PRACTICE_WAYS: Record<AppMode, readonly WayItem[]> = {
  listen: [FULL, LINES],
  shadowing: [
    LINES,
    { id: 'pauses', label: 'With pauses', title: 'Leaves time to say each line, then goes on' },
    { ...FULL, title: 'Speak along with the speaker, without a stop' },
  ],
  dictation: [
    { id: 'sentence', label: 'Sentences', title: 'Type each line' },
    { id: 'gaps', label: 'Gaps', title: 'Type only the words that are hard to hear' },
    { id: 'paragraph', label: 'Paragraphs', title: 'Hear about 5 lines, then write them all' },
  ],
};

const KEY = 'noda.way.';

export function toWay(mode: AppMode, saved: string | null): PracticeWay {
  return PRACTICE_WAYS[mode].find((w) => w.id === saved)?.id ?? PRACTICE_WAYS[mode][0].id;
}

const current: Partial<Record<AppMode, PracticeWay>> = {};
const listeners = new Set<() => void>();

export const practiceWayStore = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  get(mode: AppMode): PracticeWay {
    let way = current[mode];
    if (!way) {
      let saved: string | null = null;
      try {
        saved = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY + mode);
      } catch {
        // private mode
      }
      way = current[mode] = toWay(mode, saved);
    }
    return way;
  },
  getServer: (mode: AppMode): PracticeWay => PRACTICE_WAYS[mode][0].id,
  set(mode: AppMode, way: PracticeWay) {
    if (way === this.get(mode)) return;
    current[mode] = way;
    try {
      localStorage.setItem(KEY + mode, way);
    } catch {
      // private mode: the choice lasts this visit only
    }
    listeners.forEach((l) => l());
  },
};

/** The sound stops after each line and waits for Again or Next. */
export const isLineByLine = (way: PracticeWay): boolean => way === 'lines' || way === 'sentence' || way === 'gaps';
