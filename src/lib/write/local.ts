// noda - Write: the copy on this device. A piece is here from the first letter until
// Firestore has it, so nothing typed is lost. "My text" stays only here until the check.
import { pickNewer, settle } from './progress';
import type { Writing } from './types';

const PREFIX = 'noda.write.';

export function readLocalWritings(): Writing[] {
  try {
    const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter((k): k is string => !!k?.startsWith(PREFIX));
    return keys.flatMap((k) => {
      try {
        const w = JSON.parse(localStorage.getItem(k) ?? '') as Writing;
        return w && typeof w.id === 'string' && typeof w.text === 'string' ? [w] : [];
      } catch {
        return [];
      }
    });
  } catch {
    return [];
  }
}

export function writeLocal(w: Writing): void {
  try {
    localStorage.setItem(PREFIX + w.id, JSON.stringify(w));
  } catch {
    // Private mode or full storage: Firestore still gets it.
  }
}

export function removeLocal(id: string): void {
  try {
    localStorage.removeItem(PREFIX + id);
  } catch {
    // Nothing to remove.
  }
}

/** Saved pieces with the newer copies of this device on top, last touched first. */
export function mergeLocal(saved: readonly Writing[]): Writing[] {
  const byId = new Map(saved.map((w) => [w.id, settle(w)]));
  for (const w of readLocalWritings()) byId.set(w.id, pickNewer(w, byId.get(w.id))!);
  return [...byId.values()].sort((a, b) => b.updatedAt - a.updatedAt);
}
