/** The uid of an allowed caller, or an error the app can show. */
import { HttpsError, type CallableRequest } from "firebase-functions/v2/https";
import { getApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

import { mayUse } from "./member";

/** Keep in sync with NODA_DB_ID in analyzeShadowingPattern.ts and lib/firebase-db-id.ts. */
const NODA_DB_ID = "(default)";

export async function requireUid(request: CallableRequest): Promise<string> {
  if (!request.auth?.uid) throw new HttpsError("unauthenticated", "Sign-in required.");
  if (!(await mayUse(getFirestore(getApp(), NODA_DB_ID), request.auth, process.env.ALLOWED_USER_UID))) {
    throw new HttpsError("permission-denied", "This account cannot use noda.");
  }
  return request.auth.uid;
}
