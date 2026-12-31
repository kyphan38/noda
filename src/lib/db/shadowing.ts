// Shadowing analysis and speaking attempts in Firestore.
import { collection, getDoc, getDocs, orderBy, query, Timestamp } from 'firebase/firestore';
import { getFirebaseFirestore } from '@/lib/auth/firebase-client';
import { rescore } from '@/lib/speaking-score';
import {
  SHADOWING_ANALYSIS_VERSION,
  SPEAKING_ATTEMPT_VERSION,
  type ShadowingPatternDoc,
  type SpeakingAttempt,
} from '@/types';
import {
  getCurrentUidOrThrow,
  getUserLessonsCollectionPath,
  getShadowingAnalysisDocRef,
} from './shared';

export const getShadowingAnalysisFirestore = async (
  lessonId: string,
  sentenceId: number
): Promise<ShadowingPatternDoc | null> => {
  const uid = getCurrentUidOrThrow();
  const snapshot = await getDoc(getShadowingAnalysisDocRef(uid, lessonId, sentenceId));
  if (!snapshot.exists()) return null;
  const data = snapshot.data() as Omit<ShadowingPatternDoc, 'createdAt'> & {
    createdAt?: Timestamp;
  };
  // A doc from an older analysis version holds a shape the panel cannot render, so it
  // reads as a miss and the Cloud Function overwrites it. The v1 cache was deleted, but
  // this keeps a stray leftover from throwing in the panel instead of just re-analyzing.
  if (data.version !== SHADOWING_ANALYSIS_VERSION) return null;
  return {
    ...data,
    createdAt: data.createdAt?.toMillis() ?? Date.now(),
  };
};

/** Every saved Sounds analysis of a lesson. Reads only; it never asks the AI. */
export const listShadowingAnalysesFirestore = async (lessonId: string): Promise<ShadowingPatternDoc[]> => {
  const uid = getCurrentUidOrThrow();
  const snapshot = await getDocs(collection(getFirebaseFirestore(), getUserLessonsCollectionPath(uid), lessonId, 'shadowingAnalysis'));
  return snapshot.docs.map((d) => d.data() as ShadowingPatternDoc).filter((d) => d.version === SHADOWING_ANALYSIS_VERSION);
};

/** Every speaking-check attempt of a lesson, oldest first (written only by the Cloud Function). */
export const listSpeakingAttemptsFirestore = async (lessonId: string): Promise<SpeakingAttempt[]> => {
  const uid = getCurrentUidOrThrow();
  const snapshot = await getDocs(
    query(
      collection(getFirebaseFirestore(), getUserLessonsCollectionPath(uid), lessonId, 'speakingAttempts'),
      orderBy('createdAt', 'asc')
    )
  );
  return snapshot.docs
    .map((d) => {
      const data = d.data() as Omit<SpeakingAttempt, 'id' | 'createdAt'> & { createdAt?: Timestamp };
      return { ...data, id: d.id, createdAt: data.createdAt?.toMillis() ?? Date.now() };
    })
    .filter((a) => a.version === SPEAKING_ATTEMPT_VERSION)
    .map(rescore);
};

/**
 * Every speaking-check attempt of every lesson, oldest first, with its lesson id.
 * For the Speaking page. One query per lesson: a collection-group query would reach
 * other users' attempts, so the rules do not allow it.
 */
export const listAllSpeakingAttemptsFirestore = async (): Promise<(SpeakingAttempt & { lessonId: string })[]> => {
  const uid = getCurrentUidOrThrow();
  const lessons = await getDocs(collection(getFirebaseFirestore(), getUserLessonsCollectionPath(uid)));
  const perLesson = await Promise.all(
    lessons.docs.map(async ({ id: lessonId }) => (await listSpeakingAttemptsFirestore(lessonId)).map((a) => ({ ...a, lessonId })))
  );
  return perLesson.flat().sort((a, b) => a.createdAt - b.createdAt);
};
