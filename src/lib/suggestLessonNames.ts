// noda - Callable wrapper for the `suggestLessonNames` Cloud Function.
import { httpsCallable } from 'firebase/functions';
import { SUGGEST_LESSON_NAMES_FUNCTION_NAME } from '@/constants';
import { getFirebaseFunctions } from '@/lib/auth/firebase-client';

export type SuggestNameItemInput = {
  id: string;
  lessonId?: string;
  excerpt?: string;
  currentName?: string;
};

export type SuggestNameResult = {
  id: string;
  name: string | null;
  reason?: string;
};

function callSuggestLessonNames(items: SuggestNameItemInput[]): Promise<SuggestNameResult[]> {
  const call = httpsCallable<{ items: SuggestNameItemInput[] }, { items: SuggestNameResult[] }>(
    getFirebaseFunctions(),
    SUGGEST_LESSON_NAMES_FUNCTION_NAME,
    { timeout: 130_000 }
  );
  return call({ items }).then((r) => r.data.items);
}

/** Suggests titles for existing Firestore lessons (transcript first, audio fallback). */
export function suggestNamesForLessonIds(lessonIds: string[]): Promise<SuggestNameResult[]> {
  return callSuggestLessonNames(lessonIds.map((id) => ({ id, lessonId: id })));
}

/** Suggests titles from local .srt excerpts (used in NewLessonModal before upload). */
export function suggestNamesForExcerpts(
  items: Array<{ id: string; excerpt: string; currentName?: string }>
): Promise<SuggestNameResult[]> {
  return callSuggestLessonNames(
    items.map((it) => ({
      id: it.id,
      excerpt: it.excerpt,
      ...(it.currentName ? { currentName: it.currentName } : {}),
    }))
  );
}
