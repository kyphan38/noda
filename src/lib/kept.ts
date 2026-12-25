// noda - Last content of each screen, in memory for this page load only. Empty on the
// first load, so hydration matches the static HTML. Cleared on sign-out.
const kept = new Map<string, unknown>();

export const keptValue = <T>(key: string, first: T): T => (kept.has(key) ? (kept.get(key) as T) : first);

export function keepValue(key: string, value: unknown): void {
  kept.set(key, value);
}

export function clearKept(): void {
  kept.clear();
}
