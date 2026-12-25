// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { clearKept } from '@/lib/kept';
import { useKept } from './useKept';

afterEach(() => {
  cleanup();
  clearKept();
});

it('gives the last value back to the next visit, until sign-out', () => {
  const first = renderHook(() => useKept<string[] | null>('a', null));
  expect(first.result.current[0]).toBeNull();
  act(() => first.result.current[1](['x']));
  first.unmount();

  const second = renderHook(() => useKept<string[] | null>('a', null));
  expect(second.result.current[0]).toEqual(['x']);
  expect(renderHook(() => useKept('b', 1)).result.current[0]).toBe(1);
  second.unmount();

  clearKept();
  expect(renderHook(() => useKept<string[] | null>('a', null)).result.current[0]).toBeNull();
});
