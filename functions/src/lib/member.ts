/**
 * Who may call the functions: the owner (by uid) or a member (doc members/{email}).
 * Same rule as firestore.rules and storage.rules. No firebase imports, so the app's
 * tests can read this file (see dailyLimit.ts).
 */
type Db = { doc(path: string): { get(): Promise<{ exists: boolean }> } };
type Caller = { uid: string; token: { email?: string; email_verified?: boolean } };

export async function mayUse(db: Db, caller: Caller, ownerUid: string | undefined): Promise<boolean> {
  const owner = ownerUid?.trim();
  if (owner && caller.uid === owner) return true;
  const { email, email_verified: verified } = caller.token;
  // A slash would point at another path.
  if (!email || verified !== true || email.includes("/")) return false;
  return (await db.doc(`members/${email.toLowerCase()}`).get()).exists;
}
