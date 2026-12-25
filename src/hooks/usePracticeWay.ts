import { useSyncExternalStore } from 'react';

import { practiceWayStore, type PracticeWay } from '@/lib/practice-way';
import type { AppMode } from '@/types';

export function usePracticeWay(mode: AppMode): PracticeWay {
  return useSyncExternalStore(
    practiceWayStore.subscribe,
    () => practiceWayStore.get(mode),
    () => practiceWayStore.getServer(mode),
  );
}
