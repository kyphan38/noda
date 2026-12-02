/**
 * Talk turn: the learner answers the persona out loud; one Gemini call returns
 * the exact transcript, the persona's next line and a short review.
 *
 * Flow: auth -> recording to WAV, reject silence -> read the topic (persona,
 * level, target phrases) -> Gemini -> parse, one retry on a bad shape -> return.
 * The app keeps the session; with a sessionId the result is also put on that
 * session as `pendingTurn`, so a closed tab finds it again. The recording is not stored.
 */
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { readFileSync, unlinkSync, writeFileSync } from "fs";
import { randomUUID } from "crypto";
import * as os from "os";
import * as path from "path";

import { convertToWav } from "./lib/sliceAudio";
import { generateStructuredJson } from "./lib/geminiClient";
import { QUOTA_MESSAGE, isGeminiQuotaError, isGeminiTimeoutError } from "./lib/geminiErrors";
import { takeAiCall } from "./lib/dailyLimit";
import { wavStats } from "./lib/wavStats";
import { TURN_SCHEMA } from "./lib/talkTurnSchema";
import {
  buildTurnPrompt,
  checkTurnRequest,
  frameFor,
  parseTurnResult,
  TurnShapeError,
  type Level,
  type TurnResult,
} from "./lib/talkTurn";

/** Keep in sync with NODA_DB_ID in analyzeShadowingPattern.ts and lib/firebase-db-id.ts. */
const NODA_DB_ID = "(default)";
const GEMINI_TIMEOUT_MS = 45000;
/** Base64 size cap: a couple of minutes of opus. Callable bodies stop at 10 MB. */
const MAX_RECORDING_BASE64 = 6_000_000;
const MIN_SPEECH_SECONDS = 0.5;
const SILENCE_DBFS = -60;
/** How long a running turn blocks a second take of the same line (function timeout + margin). */
const PENDING_TURN_MS = 130_000;

type TopicDoc = {
  title?: string;
  level?: Level;
  presetId?: string;
  persona?: { name: string; role: string; style: string };
  phrases?: { id: string; text: string }[];
  scenarios?: { id: string; facts: string[]; mood?: string }[];
  memory?: { fact: string }[];
};

export const talkTurn = onCall(
  {
    region: "asia-southeast1",
    secrets: ["GEMINI_API_KEY", "ALLOWED_USER_UID"],
    // ffmpeg + two Gemini attempts.
    timeoutSeconds: 120,
    memory: "512MiB",
  },
  async (request): Promise<TurnResult & { seconds: number }> => {
    if (!request.auth?.uid) throw new HttpsError("unauthenticated", "Sign-in required.");
    const allowedUid = process.env.ALLOWED_USER_UID?.trim();
    if (!allowedUid || request.auth.uid !== allowedUid) {
      throw new HttpsError("permission-denied", "This tool is single-user only.");
    }
    const uid = request.auth.uid;
    let req;
    try {
      req = checkTurnRequest(request.data);
    } catch (e) {
      throw new HttpsError("invalid-argument", e instanceof Error ? e.message : "Bad request.");
    }
    const d = request.data as { recording?: unknown; recordingMimeType?: unknown };
    if (typeof d.recording !== "string" || !d.recording || d.recording.length > MAX_RECORDING_BASE64) {
      throw new HttpsError("invalid-argument", "The recording is missing or too long.");
    }
    if (typeof d.recordingMimeType !== "string" || !/^audio\/[\w.+-]+/.test(d.recordingMimeType)) {
      throw new HttpsError("invalid-argument", "The recording type is not audio.");
    }

    const db = getFirestore(getApp(), NODA_DB_ID);
    const extra = request.data as { sessionId?: unknown; turnIndex?: unknown };
    const sessionRef =
      typeof extra.sessionId === "string" && /^[a-z0-9-]{3,120}$/.test(extra.sessionId) && Number.isInteger(extra.turnIndex)
        ? db.doc(`users/${uid}/talkSessions/${extra.sessionId}`)
        : null;
    const turnIndex = Number(extra.turnIndex);
    // update() (not set) so a missing session is never created here; failures only cost recovery.
    const mark = (pendingTurn: unknown) => sessionRef?.update({ pendingTurn }).catch(() => {}) ?? Promise.resolve();
    const topicSnap = await db.doc(`users/${uid}/talkTopics/${req.topicId}`).get();
    const topic = topicSnap.data() as TopicDoc | undefined;
    if (!topic?.persona || !topic.level) throw new HttpsError("not-found", "Topic not found.");
    const byId = new Map((topic.phrases ?? []).map((p) => [p.id, p.text]));
    const targets = req.targetIds.filter((id) => byId.has(id)).map((id) => ({ id, text: byId.get(id)! }));

    const temp: string[] = [];
    try {
      const rawPath = path.join(os.tmpdir(), `talk-in-${randomUUID()}`);
      writeFileSync(rawPath, Buffer.from(d.recording, "base64"));
      temp.push(rawPath);
      const wavPath = await convertToWav(rawPath);
      temp.push(wavPath);
      const wav = readFileSync(wavPath);
      const stats = wavStats(wav);
      // Silence is rejected before the daily cap and the model call: free to retry.
      if (stats.dbfs < SILENCE_DBFS || stats.speechSeconds < MIN_SPEECH_SECONDS) {
        throw new HttpsError("failed-precondition", "We could not hear you, try again.");
      }
      if (!(await takeAiCall(db, uid))) {
        throw new HttpsError("resource-exhausted", "Daily AI limit reached. Try again tomorrow.");
      }
      await mark({ index: turnIndex, until: Date.now() + PENDING_TURN_MS });

      const prompt = buildTurnPrompt(req, {
        level: topic.level,
        frame: frameFor(topic.presetId),
        topicTitle: topic.title ?? "",
        persona: topic.persona,
        targets,
        facts: topic.scenarios?.find((s) => s.id === req.scenarioId)?.facts ?? [],
        mood: topic.scenarios?.find((s) => s.id === req.scenarioId)?.mood,
        memory: (topic.memory ?? []).map((m) => m.fact).slice(-4),
        explain: topic.presetId?.startsWith("explain-") === true,
      });
      const audio = { inlineData: { mimeType: "audio/wav", data: wav.toString("base64") } };
      for (let attempt = 1; ; attempt++) {
        try {
          const raw = await generateStructuredJson([{ role: "user", parts: [{ text: prompt }, audio] }], TURN_SCHEMA, {
            timeoutMs: GEMINI_TIMEOUT_MS,
            // Low: the transcript must not be "improved"; a little room for the reply.
            temperature: 0.3, label: "talkTurn"
          });
          const result = parseTurnResult(raw, targets.map((t) => t.id));
          if (!result.transcript) throw new HttpsError("failed-precondition", "We could not hear you, try again.");
          const out = { ...result, seconds: Math.round(stats.speechSeconds * 10) / 10 };
          await mark({ index: turnIndex, result: out, at: Date.now() });
          return out;
        } catch (e) {
          if (!(e instanceof TurnShapeError) || attempt >= 2) throw e;
          console.warn("[talkTurn] bad shape, retrying:", e.message);
        }
      }
    } catch (e) {
      await mark(FieldValue.delete());
      if (e instanceof HttpsError) throw e;
      if (isGeminiQuotaError(e)) throw new HttpsError("resource-exhausted", QUOTA_MESSAGE);
      if (isGeminiTimeoutError(e)) throw new HttpsError("deadline-exceeded", "That took too long, try again.");
      // The error only: never the transcript.
      console.error("[talkTurn] failed", e instanceof Error ? e.message : String(e));
      throw new HttpsError("internal", "Could not check this answer, try again.");
    } finally {
      for (const f of temp) {
        try {
          unlinkSync(f);
        } catch {
          // Already gone.
        }
      }
    }
  }
);
