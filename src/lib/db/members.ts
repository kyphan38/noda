// People besides the owner who may use the app: a doc members/{email}, added in the
// Firebase console. The rules and the functions check the same doc.
import type { User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { getFirebaseFirestore } from '@/lib/auth/firebase-client';

export async function isMember(user: User): Promise<boolean> {
  if (!user.email || !user.emailVerified) return false;
  return (await getDoc(doc(getFirebaseFirestore(), 'members', user.email.toLowerCase()))).exists();
}
