import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';

import { keepValue, keptValue } from '@/lib/kept';

/**
 * State that outlives its screen: coming back to a tab shows the last content at
 * once, while the screen loads fresh data behind it.
 */
export function useKept<T>(key: string, first: T): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => keptValue(key, first));
  useEffect(() => keepValue(key, value), [key, value]);
  return [value, setValue];
}
