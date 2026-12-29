// noda - Small stores shared by parts of the lesson screen that sit far apart in the tree.
// Not pure (they hold state), but no React and no Firebase.

type Listener = () => void;

function store<T>(initial: T) {
  let value = initial;
  const listeners = new Set<Listener>();
  return {
    get: () => value,
    set(next: T) {
      if (Object.is(next, value)) return;
      value = next;
      listeners.forEach((l) => l());
    },
    subscribe(l: Listener) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
}

/** The open lesson, for code that records misses. */
export const currentLessonStore = store<{ id: string; name: string; youtube: boolean } | null>(null);

/** Sentence playing slower because it was hard (N4), or null. */
export const slowSentenceStore = store<number | null>(null);

let slowEnd: (() => void) | null = null;

/** The dictation handlers register how to put the speed back. */
export function setSlowEnd(fn: (() => void) | null): void {
  slowEnd = fn;
}

/** Back to the chosen speed (leaving Dictation, or another lesson). */
export function endSlowNow(): void {
  if (slowSentenceStore.get() !== null) slowEnd?.();
}

/** The stretch being played for paragraph dictation (N7) or the speaking check, outside the per-sentence rules. */
export const playRangeStore = store<{ start: number; end: number } | null>(null);

let rangePlayer: ((start: number, end: number) => void) | null = null;

/** The playback loop registers how to play a stretch of the media. */
export function setRangePlayer(fn: ((start: number, end: number) => void) | null): void {
  rangePlayer = fn;
}

/** Plays from `start` to `end`, then stops. */
export function playRange(start: number, end: number): void {
  rangePlayer?.(start, end);
}

let playbackStop: ((to?: number) => void) | null = null;

/** The playback loop registers how to stop everything it plays or is about to play. */
export function setPlaybackStop(fn: ((to?: number) => void) | null): void {
  playbackStop = fn;
}

/** Stops the media and any line waiting to repeat. `to` puts the lesson back at that time. */
export function stopPlayback(to?: number): void {
  playbackStop?.(to);
}

/** Opens the speaking check; the lesson view sets it while the check is available. */
export const speakingOpenerStore = store<(() => void) | null>(null);

const WORDS_KEY = 'noda.wordCards';

function readWordsOn(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(WORDS_KEY) === 'on';
  } catch {
    return false;
  }
}

/** Word cards on double click (N3): off until turned on. Per device. */
export const wordCardsOnStore = (() => {
  const s = store<boolean>(readWordsOn());
  return {
    get: s.get,
    set(on: boolean) {
      s.set(on);
      try {
        localStorage.setItem(WORDS_KEY, on ? 'on' : 'off');
      } catch {
        // private mode: the choice lasts this visit only
      }
    },
    subscribe: s.subscribe,
  };
})();

/** The one word card open: its sentence and word index, or null. */
export const openWordStore = store<{ sentenceId: number; index: number } | null>(null);

/** The name of the old Auto VI switch, so that choice carries over. */
const VI_KEY = 'noda.autoTranslate';

/** VI on the player: each sentence shows in Vietnamese as you reach it (in Dictation once typed right). Per device. */
export const viOnStore = (() => {
  let initial = false;
  try {
    initial = typeof localStorage !== 'undefined' && localStorage.getItem(VI_KEY) === 'on';
  } catch {
    // private mode
  }
  const s = store<boolean>(initial);
  return {
    get: s.get,
    set(on: boolean) {
      s.set(on);
      try {
        localStorage.setItem(VI_KEY, on ? 'on' : 'off');
      } catch {
        // private mode: the choice lasts this visit only
      }
    },
    subscribe: s.subscribe,
  };
})();
