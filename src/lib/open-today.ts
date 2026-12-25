/** `/` shows lessons only when the link asks for them; the bare address opens Today. */
export function wantsToday(search: string): boolean {
  const q = new URLSearchParams(search);
  return !['lesson', 'id', 'item', 'open', 'view'].some((k) => q.has(k));
}
