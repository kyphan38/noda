import { useCallback, useEffect, useState } from 'react';
import { markSoundKnown, unmarkSoundKnown, watchKnownSounds } from '@/lib/db';
import type { KnownSounds } from '@/lib/known-sounds';

const NONE: KnownSounds = {};

/** The sounds marked "Got it"; null until they are read. Signed out or not allowed: none. */
export function useKnownSounds() {
  const [known, setKnown] = useState<KnownSounds | null>(null);

  useEffect(() => {
    try {
      return watchKnownSounds(setKnown, () => setKnown(NONE));
    } catch {
      setKnown(NONE); // signed out or E2E mode
    }
  }, []);

  const setSoundKnown = useCallback((key: string, on: boolean) => {
    (on ? markSoundKnown(key) : unmarkSoundKnown(key)).catch((e) => console.warn('[known-sounds] save failed', e));
  }, []);

  return { known, setSoundKnown };
}
