/**
 * Write check: marks places in the learner's own text with hints; answers come
 * along and the app hides them until the learner has tried.
 *
 * Flow: auth -> size and internal-data check -> claim the piece (a second tap
 * gets the saved check, or waits) -> Gemini, one retry on a bad shape -> save
 * `first` + `check` on the piece in one transaction -> return.
 */
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { randomUUID } from "crypto";
import { getApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

import { generateStructuredJson } from "./lib/geminiClient";
import { QUOTA_MESSAGE, isGeminiQuotaError, isGeminiTimeoutError } from "./lib/geminiErrors";
import { takeAiCall } from "./lib/dailyLimit";
import { buildWriteCheckPrompt, checkWriteRequest, parseWriteCheck, tooManyLost, WriteShapeError, type WriteCheck } from "./lib/writeCheck";
import { WRITE_CHECK_SCHEMA } from "./lib/writeCheckSchema";
import { findInternalData } from "./shared/safety/internal-data";

/** Keep in sync with NODA_DB_ID in analyzeShadowingPattern.ts and lib/firebase-db-id.ts. */
const NODA_DB_ID = "(default)";
const GEMINI_TIMEOUT_MS = 45000;
/** How long a running check blocks a second one (function timeout + margin). */
const CLAIM_MS = 130_000;

type Doc = { first?: string; check?: WriteCheck; createdAt?: number; checkingUntil?: number; claimId?: string };
type Result = { first: string; check: WriteCheck };

export const writeCheck = onCall(
  {
    region: "asia-southeast1",
    secrets: ["GEMINI_API_KEY", "ALLOWED_USER_UID"],
    // Two Gemini attempts.
    timeoutSeconds: 120,
  },
  async (request): Promise<Result> => {
    if (!request.auth?.uid) throw new HttpsError("unauthenticated", "Sign-in required.");
    const allowedUid = process.env.ALLOWED_USER_UID?.trim();
    if (!allowedUid || request.auth.uid !== allowedUid) {
      throw new HttpsError("permission-denied", "This tool is single-user only.");
    }
    const uid = request.auth.uid;
    let req;
    try {
      req = checkWriteRequest(request.data);
    } catch (e) {
      throw new HttpsError("invalid-argument", e instanceof Error ? e.message : "Bad request.");
    }
    const found = findInternalData([req.promptText, req.prior, ...req.goals, req.text].join("\n"));
    if (found.length > 0) throw new HttpsError("invalid-argument", `Remove ${found.join(", ")} first.`);

    const db = getFirestore(getApp(), NODA_DB_ID);
    const ref = db.doc(`users/${uid}/writings/${req.writingId}`);
    const claimId = randomUUID();
    let isNew = false;
    const saved = await db.runTransaction(async (tx): Promise<Result | null> => {
      const doc = (await tx.get(ref)).data() as Doc | undefined;
      isNew = !doc;
      if (doc?.check && doc.first) return { first: doc.first, check: doc.check };
      if ((doc?.checkingUntil ?? 0) > Date.now()) throw new HttpsError("aborted", "Still checking. Wait a moment.");
      tx.set(ref, { checkingUntil: Date.now() + CLAIM_MS, claimId }, { merge: true });
      return null;
    });
    if (saved) return saved;

    try {
      if (!(await takeAiCall(db, uid))) {
        throw new HttpsError("resource-exhausted", "Daily AI limit reached. Try again tomorrow.");
      }
      const prompt = buildWriteCheckPrompt(req);
      let check: WriteCheck | null = null;
      for (let attempt = 1; !check; attempt++) {
        try {
          const raw = await generateStructuredJson([{ role: "user", parts: [{ text: prompt }] }], WRITE_CHECK_SCHEMA, {
            timeoutMs: GEMINI_TIMEOUT_MS,
            temperature: 0.2,
            // Low: same marks as default thinking on the eval samples, in 2-6 s instead of 7-25 s.
            thinkingLow: true,
            label: "writeCheck",
          });
          const parsed = parseWriteCheck(raw, req);
          if (attempt === 1 && tooManyLost(parsed.check.marks.length, parsed.lost)) throw new WriteShapeError(`${parsed.lost} marks did not fit.`);
          check = parsed.check;
        } catch (e) {
          if (!(e instanceof WriteShapeError) || attempt >= 2) throw e;
          console.warn("[writeCheck] bad shape, retrying:", e.message);
        }
      }
      const done: Result = { first: req.text, check };
      return await db.runTransaction(async (tx): Promise<Result> => {
        const doc = (await tx.get(ref)).data() as Doc | undefined;
        // A newer call finished first: its check is the one on the screen.
        if (doc?.check && doc.first) return { first: doc.first, check: doc.check };
        const now = Date.now();
        // "My text" stays on the device until this moment, so the piece may be new here: write it whole.
        // Goals, earlier parts and the usual mistake only serve the prompt.
        const { writingId: id, text, kind, channel, promptText, level } = req;
        const about = { kind, ...(channel ? { channel } : {}), promptText, level };
        tx.set(
          ref,
          { id, ...about, text, ...done, status: "checked", createdAt: doc?.createdAt ?? now, updatedAt: now, checkedAt: now, checkingUntil: FieldValue.delete(), claimId: FieldValue.delete() },
          { merge: true }
        );
        return done;
      });
    } catch (e) {
      // Give the piece back, but only when this call still holds it.
      await db
        .runTransaction(async (tx) => {
          const doc = (await tx.get(ref)).data() as Doc | undefined;
          if (doc?.claimId !== claimId) return;
          if (isNew && !doc.createdAt) tx.delete(ref);
          else tx.update(ref, { checkingUntil: FieldValue.delete(), claimId: FieldValue.delete() });
        })
        .catch(() => {});
      if (e instanceof HttpsError) throw e;
      if (isGeminiQuotaError(e)) throw new HttpsError("resource-exhausted", QUOTA_MESSAGE);
      if (isGeminiTimeoutError(e)) throw new HttpsError("deadline-exceeded", "That took too long, try again.");
      // The error only: never the text.
      console.error("[writeCheck] failed", e instanceof Error ? e.message : String(e));
      throw new HttpsError("internal", "Could not check this text, try again.");
    }
  }
);
