import { useEffect, useRef, type RefObject } from 'react';

import { DEFAULT_REPEAT_COUNT } from '@/constants';
import type { AppMode, RepeatCount } from '@/types';

/** Each tab keeps its own repeat count: endless repeat in Dictation must not hold Listen on one line. */
export function useRepeatPerMode(
  appMode: AppMode,
  repeatCountRef: RefObject<RepeatCount>,
  changeRepeatCount: (count: RepeatCount) => void
) {
  const mode = useRef(appMode);
  const kept = useRef<Partial<Record<AppMode, RepeatCount>>>({});
  useEffect(() => {
    if (mode.current === appMode) return;
    kept.current[mode.current] = repeatCountRef.current;
    mode.current = appMode;
    changeRepeatCount(kept.current[appMode] ?? DEFAULT_REPEAT_COUNT);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- on a tab change only
  }, [appMode]);
}
