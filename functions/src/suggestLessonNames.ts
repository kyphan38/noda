/**
 * Suggests short English titles for lessons from their transcripts, falling back
 * to the opening audio clip (Storage) or YouTube segment when no transcript exists.
 */

import { onCall, HttpsError } from "firebase-functions/v2/https";
import { Type, type Part, type Schema } from "@google/genai";
import { getApp } from "firebase-admin/app";
import { getStorage } from "firebase-admin/storage";
import { readFileSync, unlinkSync } from "fs";

import { analysisAudioPath, fetchAnalysisAudio } from "./lib/analysisAudio";
import { youtubeClipPart } from "./lib/clipSource";
import { takeAiCall } from "./lib/dailyLimit";
import { generateStructuredJson } from "./lib/geminiClient";
import { isGeminiQuotaError, isGeminiTimeoutError } from "./lib/geminiErrors";
import {
  AUDIO_SAMPLE_SECONDS,
  MAX_AUDIO_ITEMS,
  MIN_EXCERPT_CHARS,
  YOUTUBE_SAMPLE_SECONDS,
  buildAudioNamePrompt,
  buildBatchNamePrompt,
  checkSuggestNamesRequest,
  extractTranscriptExcerpt,
  parseAudioName,
  parseBatchNames,
  type SuggestNameResult,
} from "./lib/lessonName";
import { sliceAudioClip } from "./lib/sliceAudio";
import { failWith, openUser } from "./lib/vocabCall";
import { wavStats } from "./lib/wavStats";

const GEMINI_TIMEOUT_MS = 45_000;
const SILENCE_DBFS = -60;
const YOUTUBE_VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export const BATCH_NAMES_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: { id: { type: Type.STRING }, name: { type: Type.STRING } },
        required: ["id", "name"],
      },
    },
  },
  required: ["items"],
};

export const SINGLE_NAME_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: { name: { type: Type.STRING } },
  required: ["name"],
};

type TextJob = { id: string; excerpt: string; currentName?: string };
type AudioJob =
  | { id: string; kind: "storage"; mediaPath: string; copyPath: string; currentName?: string }
  | { id: string; kind: "youtube"; videoId: string; currentName?: string };

function removeQuietly(filePath: string | null): void {
  if (!filePath) return;
  try {
    unlinkSync(filePath);
  } catch {
    // best-effort tmp cleanup
  }
}

async function callWithOneRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (isGeminiTimeoutError(e) || isGeminiQuotaError(e)) throw e;
    return await fn();
  }
}

async function suggestSingleFromClip(clip: Part, currentName?: string, lowMediaResolution = false): Promise<string> {
  const prompt = buildAudioNamePrompt(currentName);
  return callWithOneRetry(async () => {
    const raw = await generateStructuredJson(
      [{ role: "user", parts: [{ text: prompt }, clip] }],
      SINGLE_NAME_SCHEMA,
      {
        timeoutMs: GEMINI_TIMEOUT_MS,
        lowMediaResolution,
        temperature: 0.2,
        thinkingLow: true,
        label: "suggestLessonNames-audio",
      }
    );
    return parseAudioName(raw);
  });
}

export const suggestLessonNames = onCall(
  {
    region: "asia-southeast1",
    secrets: ["GEMINI_API_KEY", "ALLOWED_USER_UID"],
    timeoutSeconds: 120,
    memory: "512MiB",
  },
  async (request): Promise<{ items: SuggestNameResult[] }> => {
    const { db, uid } = await openUser(request);
    let req;
    try {
      req = checkSuggestNamesRequest(request.data);
    } catch (e) {
      throw new HttpsError("invalid-argument", e instanceof Error ? e.message : "Bad request.");
    }

    const results = new Map<string, SuggestNameResult>();
    const textQueue: TextJob[] = [];
    const audioQueue: AudioJob[] = [];

    const lessonItems = req.items.filter((it) => !it.excerpt && it.lessonId);
    for (const it of req.items) {
      if (it.excerpt) {
        if (it.excerpt.length < MIN_EXCERPT_CHARS) {
          results.set(it.id, { id: it.id, name: null, reason: "Transcript is too short to suggest a name." });
        } else {
          textQueue.push({ id: it.id, excerpt: it.excerpt, currentName: it.currentName });
        }
      }
    }

    if (lessonItems.length > 0) {
      const refs = lessonItems.flatMap((it) => [
        db.doc(`users/${uid}/lessons/${it.lessonId}`),
        db.doc(`users/${uid}/lessons/${it.lessonId}/content/main`),
      ]);
      const snaps = await db.getAll(...refs);
      lessonItems.forEach((it, idx) => {
        const lessonSnap = snaps[idx * 2];
        const contentSnap = snaps[idx * 2 + 1];
        if (!lessonSnap.exists) {
          results.set(it.id, { id: it.id, name: null, reason: "Lesson not found." });
          return;
        }
        const lesson = lessonSnap.data() as Record<string, unknown>;
        const content = contentSnap.exists ? (contentSnap.data() as Record<string, unknown>) : undefined;
        const rawText =
          (typeof content?.transcriptText === "string" && content.transcriptText) ||
          (typeof lesson.transcriptText === "string" && lesson.transcriptText) ||
          "";
        const excerpt = extractTranscriptExcerpt(rawText);
        if (excerpt.length >= MIN_EXCERPT_CHARS) {
          textQueue.push({ id: it.id, excerpt, currentName: it.currentName });
          return;
        }
        const videoId = typeof lesson.youtubeVideoId === "string" ? lesson.youtubeVideoId.trim() : "";
        if (YOUTUBE_VIDEO_ID.test(videoId)) {
          audioQueue.push({ id: it.id, kind: "youtube", videoId, currentName: it.currentName });
          return;
        }
        const mediaPath = typeof lesson.mediaPath === "string" ? lesson.mediaPath : "";
        const copyPath = mediaPath ? analysisAudioPath(uid, mediaPath) : null;
        if (mediaPath && copyPath) {
          audioQueue.push({ id: it.id, kind: "storage", mediaPath, copyPath, currentName: it.currentName });
          return;
        }
        results.set(it.id, { id: it.id, name: null, reason: "No transcript or audio." });
      });
    }

    if (textQueue.length > 0) {
      if (!(await takeAiCall(db, uid))) {
        throw new HttpsError("resource-exhausted", "Daily AI limit reached. Try again tomorrow.");
      }
      try {
        const prompt = buildBatchNamePrompt(textQueue);
        const ids = textQueue.map((j) => j.id);
        const fresh = await callWithOneRetry(async () => {
          const raw = await generateStructuredJson(
            [{ role: "user", parts: [{ text: prompt }] }],
            BATCH_NAMES_SCHEMA,
            {
              timeoutMs: GEMINI_TIMEOUT_MS,
              temperature: 0.2,
              thinkingLow: true,
              label: "suggestLessonNames",
            }
          );
          return parseBatchNames(raw, ids);
        });
        for (const row of fresh) {
          results.set(row.id, { id: row.id, name: row.name });
        }
      } catch (e) {
        failWith("suggestLessonNames", e);
      }
    }

    const isSingleRequest = req.items.length === 1;
    const bucket = audioQueue.some((j) => j.kind === "storage") ? getStorage(getApp()).bucket() : null;

    for (let i = 0; i < audioQueue.length; i++) {
      const job = audioQueue[i];
      if (i >= MAX_AUDIO_ITEMS) {
        results.set(job.id, { id: job.id, name: null, reason: "Too many audio-only items in one request." });
        continue;
      }
      if (!(await takeAiCall(db, uid))) {
        throw new HttpsError("resource-exhausted", "Daily AI limit reached. Try again tomorrow.");
      }
      let localCopy: string | null = null;
      let wavPath: string | null = null;
      try {
        let name: string;
        if (job.kind === "youtube") {
          const clip = youtubeClipPart(job.videoId, 0, YOUTUBE_SAMPLE_SECONDS);
          name = await suggestSingleFromClip(clip, job.currentName, true);
        } else {
          localCopy = await fetchAnalysisAudio(bucket!, job.mediaPath, job.copyPath);
          wavPath = await sliceAudioClip(localCopy, 0, AUDIO_SAMPLE_SECONDS);
          const wav = readFileSync(wavPath);
          const stats = wavStats(wav);
          if (stats.seconds < 0.5 || stats.dbfs <= SILENCE_DBFS) {
            results.set(job.id, { id: job.id, name: null, reason: "No speech found in audio." });
            continue;
          }
          const clip: Part = { inlineData: { mimeType: "audio/wav", data: wav.toString("base64") } };
          name = await suggestSingleFromClip(clip, job.currentName, false);
        }
        results.set(job.id, { id: job.id, name });
      } catch (e) {
        if (isSingleRequest || isGeminiQuotaError(e)) failWith("suggestLessonNames", e);
        console.error("[suggestLessonNames-audio] failed", e instanceof Error ? e.message : String(e));
        results.set(job.id, { id: job.id, name: null, reason: "Could not read audio." });
      } finally {
        removeQuietly(wavPath);
        removeQuietly(localCopy);
      }
    }

    return {
      items: req.items.map((it) => results.get(it.id) ?? { id: it.id, name: null, reason: "No suggestion." }),
    };
  }
);
