/**
 * Talk wrap: notes for a finished talk (missed chances, swaps, closing drill,
 * older phrases used without help). Reads the session the app saved, makes the
 * notes with one text-only model call, and saves them on the session as `wrap`.
 * A second call returns the saved notes: no model call, not counted.
 */
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { WRAP_SCHEMA } from "./lib/talkSchemas";
import { getApp } from "firebase-admin/app";
import { FieldValue, getFirestore, type DocumentReference } from "firebase-admin/firestore";
import { generateStructuredJson } from "./lib/geminiClient";
import { QUOTA_MESSAGE, isGeminiQuotaError, isGeminiTimeoutError } from "./lib/geminiErrors";
import { takeAiCall } from "./lib/dailyLimit";
import { buildWrapPrompt, checkWrapRequest, mergeMemory, parseWrap, WrapShapeError, type MemoryFact, type TalkWrap, type WrapTurn } from "./lib/talkWrap";

/** Keep in sync with NODA_DB_ID in analyzeShadowingPattern.ts and lib/firebase-db-id.ts. */
const NODA_DB_ID = "(default)";
const GEMINI_TIMEOUT_MS = 45000;
/** Two model attempts plus margin; then a new call may start. */
const WRAP_PENDING_MS = 110_000;
/** A waiting call gives up before its own 120 s timeout. */
const WRAP_WAIT_MS = 100_000;

type SessionDoc = {
  topicId?: string;
  setIndex?: number;
  wrap?: TalkWrap;
  turns?: { ai?: { text?: string }; transcript?: string; review?: { natural?: string }; usedPhraseIds?: string[] }[];
};
type TopicDoc = { phrases?: { id: string; text: string; setIndex: number; removed?: boolean }[]; memory?: MemoryFact[] };

export const talkWrap = onCall(
  {
    region: "asia-southeast1",
    secrets: ["GEMINI_API_KEY", "ALLOWED_USER_UID"],
    timeoutSeconds: 120,
  },
  async (request): Promise<TalkWrap> => {
    if (!request.auth?.uid) throw new HttpsError("unauthenticated", "Sign-in required.");
    const allowedUid = process.env.ALLOWED_USER_UID?.trim();
    if (!allowedUid || request.auth.uid !== allowedUid) {
      throw new HttpsError("permission-denied", "This tool is single-user only.");
    }
    const uid = request.auth.uid;
    let req;
    try {
      req = checkWrapRequest(request.data);
    } catch (e) {
      throw new HttpsError("invalid-argument", e instanceof Error ? e.message : "Bad request.");
    }

    const db = getFirestore(getApp(), NODA_DB_ID);
    const sessionRef = db.doc(`users/${uid}/talkSessions/${req.sessionId}`);
    const session = (await sessionRef.get()).data() as SessionDoc | undefined;
    if (!session?.topicId) throw new HttpsError("not-found", "Talk not found.");
    if (session.wrap) return session.wrap;
    const turns: WrapTurn[] = (session.turns ?? []).map((t) => ({
      ai: t.ai?.text ?? "",
      you: t.transcript ?? "",
      natural: t.review?.natural ?? "",
    }));
    if (turns.length === 0) throw new HttpsError("failed-precondition", "This talk has no answers yet.");

    const topicRef = db.doc(`users/${uid}/talkTopics/${session.topicId}`);
    const topic = (await topicRef.get()).data() as TopicDoc | undefined;
    const targets = (topic?.phrases ?? []).filter((p) => p.setIndex === session.setIndex && !p.removed).map((p) => ({ id: p.id, text: p.text }));
    const usedIds = (session.turns ?? []).flatMap((t) => t.usedPhraseIds ?? []);

    // One wrap at a time per talk: a second call (reload, second tab) waits for the first.
    const claim = await db.runTransaction(async (tx) => {
      const cur = (await tx.get(sessionRef)).data() as (SessionDoc & { wrapPendingUntil?: number }) | undefined;
      if (cur?.wrap) return { wrap: cur.wrap };
      if (typeof cur?.wrapPendingUntil === "number" && cur.wrapPendingUntil > Date.now()) return { pending: true };
      tx.set(sessionRef, { wrapPendingUntil: Date.now() + WRAP_PENDING_MS }, { merge: true });
      return {};
    });
    if (claim.wrap) return claim.wrap;
    if (claim.pending) return waitForWrap(sessionRef);

    if (!(await takeAiCall(db, uid))) {
      await sessionRef.set({ wrapPendingUntil: FieldValue.delete() }, { merge: true });
      throw new HttpsError("resource-exhausted", "Daily AI limit reached. Try again tomorrow.");
    }
    const prompt = buildWrapPrompt(turns, targets, req.known, usedIds);
    try {
      for (let attempt = 1; ; attempt++) {
        try {
          const raw = await generateStructuredJson([{ role: "user", parts: [{ text: prompt }] }], WRAP_SCHEMA, {
            timeoutMs: GEMINI_TIMEOUT_MS,
            temperature: 0.2, label: "talkWrap"
          });
          const wrap = parseWrap(
            raw,
            turns.length,
            targets.map((t) => t.id),
            req.known.map((k) => k.key)
          );
          await sessionRef.set({ wrap, wrapPendingUntil: FieldValue.delete() }, { merge: true });
          // The topic's character remembers you next time.
          if (topic && wrap.remember.length > 0) {
            await topicRef.set({ memory: mergeMemory(topic.memory ?? [], wrap.remember, Date.now()) }, { merge: true });
          }
          return wrap;
        } catch (e) {
          if (!(e instanceof WrapShapeError) || attempt >= 2) throw e;
          console.warn("[talkWrap] bad shape, retrying:", e.message);
        }
      }
    } catch (e) {
      await sessionRef.set({ wrapPendingUntil: FieldValue.delete() }, { merge: true }).catch(() => {});
      if (isGeminiQuotaError(e)) throw new HttpsError("resource-exhausted", QUOTA_MESSAGE);
      if (isGeminiTimeoutError(e)) throw new HttpsError("deadline-exceeded", "That took too long, try again.");
      console.error("[talkWrap] failed", e instanceof Error ? e.message : String(e));
      throw new HttpsError("internal", "Could not make the notes, try again.");
    }
  }
);

/** Polls the session until the running wrap call saves its notes. */
async function waitForWrap(ref: DocumentReference): Promise<TalkWrap> {
  const stop = Date.now() + WRAP_WAIT_MS;
  while (Date.now() < stop) {
    await new Promise((r) => setTimeout(r, 2000));
    const cur = (await ref.get()).data() as { wrap?: TalkWrap; wrapPendingUntil?: number } | undefined;
    if (cur?.wrap) return cur.wrap;
    if (!cur?.wrapPendingUntil) break;
  }
  throw new HttpsError("deadline-exceeded", "That took too long, try again.");
}
