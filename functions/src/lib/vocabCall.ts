/** What wordSet, wordUse and writeFix share: who may call, the kept word, one counted model call, and errors to show. */
import { HttpsError, type CallableRequest } from "firebase-functions/v2/https";
import { getApp } from "firebase-admin/app";
import { getFirestore, type DocumentReference, type Firestore } from "firebase-admin/firestore";
import type { Schema } from "@google/genai";

import { takeAiCall } from "./dailyLimit";
import { generateStructuredJson } from "./geminiClient";
import { QUOTA_MESSAGE, isGeminiQuotaError, isGeminiTimeoutError } from "./geminiErrors";
import { WordShapeError, type WordSet } from "./wordSet";

/** Keep in sync with NODA_DB_ID in analyzeShadowingPattern.ts and lib/firebase-db-id.ts. */
const NODA_DB_ID = "(default)";

export const VOCAB_OPTIONS = { region: "asia-southeast1", secrets: ["GEMINI_API_KEY", "ALLOWED_USER_UID"], timeoutSeconds: 120 };

export type VocabDoc = { word: string; sentence: string; meaning?: string; asked?: number; set?: WordSet };

/** The one user of this app, or an error. */
export function openUser(request: CallableRequest): { db: Firestore; uid: string } {
  if (!request.auth?.uid) throw new HttpsError("unauthenticated", "Sign-in required.");
  const allowedUid = process.env.ALLOWED_USER_UID?.trim();
  if (!allowedUid || request.auth.uid !== allowedUid) throw new HttpsError("permission-denied", "This tool is single-user only.");
  return { db: getFirestore(getApp(), NODA_DB_ID), uid: request.auth.uid };
}

export async function openVocab(request: CallableRequest): Promise<{ db: Firestore; uid: string; ref: DocumentReference; doc: VocabDoc }> {
  const { db, uid } = openUser(request);
  const id = (request.data as { id?: unknown } | undefined)?.id;
  if (typeof id !== "string" || !/^[a-z0-9-]{1,80}$/.test(id)) throw new HttpsError("invalid-argument", "Bad word id.");
  const ref = db.doc(`users/${uid}/vocab/${id}`);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError("not-found", "This word is not in your list.");
  return { db, uid, ref, doc: snap.data() as VocabDoc };
}

/** One model call, counted in the daily cap, asked once more when the shape is wrong. */
export async function askJson<T>(
  o: { db: Firestore; uid: string },
  label: string,
  prompt: string,
  schema: Schema,
  temperature: number,
  parse: (raw: string | undefined) => T
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    if (!(await takeAiCall(o.db, o.uid))) throw new HttpsError("resource-exhausted", "Daily AI limit reached. Try again tomorrow.");
    try {
      return parse(await generateStructuredJson([{ role: "user", parts: [{ text: prompt }] }], schema, { timeoutMs: 40_000, temperature, thinkingLow: true, label }));
    } catch (e) {
      if (!(e instanceof WordShapeError) || attempt >= 2) throw e;
      console.warn(`[${label}] bad shape, retrying:`, e.message);
    }
  }
}

/** Never returns: turns any failure into an error the app can show. */
export function failWith(label: string, e: unknown): never {
  if (e instanceof HttpsError) throw e;
  if (isGeminiQuotaError(e)) throw new HttpsError("resource-exhausted", QUOTA_MESSAGE);
  if (isGeminiTimeoutError(e)) throw new HttpsError("deadline-exceeded", "That took too long, try again.");
  // The error only: never the text.
  console.error(`[${label}] failed`, e instanceof Error ? e.message : String(e));
  throw new HttpsError("internal", "Could not do that now, try again.");
}
