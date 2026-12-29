// ---------------------------------------------------------------------------
// noda - suggest and apply clean English titles for existing lessons.
//
// Transcript-first (batches of 15 per Gemini text call). Transcript-less
// lessons fall back to the first 45s of audio (or 60s on YouTube) unless
// --no-audio is passed.
//
// Dry run by default; pass --commit to write new names to Firestore.
//
//   node --env-file=.env.local scripts/rename-lessons.mjs
//   node --env-file=.env.local scripts/rename-lessons.mjs --all
//   node --env-file=.env.local scripts/rename-lessons.mjs --out /tmp/noda-renames.json
//   node --env-file=.env.local scripts/rename-lessons.mjs --from /tmp/noda-renames.json --commit
//   node --env-file=.env.local scripts/rename-lessons.mjs --commit
//
// Optional flags:
//   --all        Include all non-trashed lessons (default: generic names only).
//   --no-audio   Skip audio/YouTube fallback for lessons without transcripts.
//   --uid <id>   Limit to one user (defaults to NEXT_PUBLIC_ALLOWED_USER_UID or all users).
//   --out <path> Save proposed renames as an editable JSON file.
//   --from <p>   Read reviewed renames from JSON file (skips Gemini calls).
//   --commit     Apply renames to Firestore.
// ---------------------------------------------------------------------------
import { randomUUID } from "crypto";
import { existsSync, readFileSync, unlinkSync, writeFileSync } from "fs";
import { createRequire } from "module";
import * as os from "os";
import * as path from "path";
import { fileURLToPath } from "url";

const functionsRequire = createRequire(
  fileURLToPath(new URL("../functions/package.json", import.meta.url))
);
const { cert, initializeApp } = functionsRequire("firebase-admin/app");
const { getFirestore } = functionsRequire("firebase-admin/firestore");
const { getStorage } = functionsRequire("firebase-admin/storage");
const { GoogleGenAI, MediaResolution, ThinkingLevel, Type } = functionsRequire("@google/genai");
const ffmpegPath = functionsRequire("ffmpeg-static");
const ffmpeg = functionsRequire("fluent-ffmpeg");

if (ffmpegPath) ffmpeg.setFfmpegPath(ffmpegPath);

const DB_ID = "(default)";
const MAX_BATCH = 15;
const MAX_EXCERPT_CHARS = 2400;
const MIN_EXCERPT_CHARS = 30;
const MAX_NAME_CHARS = 100;
const AUDIO_SAMPLE_SECONDS = 45;
const YOUTUBE_SAMPLE_SECONDS = 60;
const LONG_DASH = String.fromCharCode(0x2014);
const LONG_DASH_RE = new RegExp(`\\s*${LONG_DASH}\\s*`, "g");
const TIMESTAMP_LINE = /\d{1,2}:\d{2}:\d{2}[.,]\d{3}\s*-->\s*\d{1,2}:\d{2}:\d{2}[.,]\d{3}/;
const VTT_HEADER = /^(WEBVTT|NOTE|STYLE|REGION)\b/i;
const YOUTUBE_VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

const args = process.argv.slice(2);
const hasFlag = (flag) => args.includes(flag);
const getArgValue = (flag) => {
  const idx = args.indexOf(flag);
  if (idx < 0 || idx + 1 >= args.length) return null;
  return args[idx + 1];
};

const COMMIT = hasFlag("--commit");
const ALL = hasFlag("--all");
const NO_AUDIO = hasFlag("--no-audio");
const OUT_PATH = getArgValue("--out");
const FROM_PATH = getArgValue("--from");
const ONLY_UID = getArgValue("--uid") || process.env.NEXT_PUBLIC_ALLOWED_USER_UID?.trim() || null;

const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID;
const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY;
const bucketName = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
const geminiKey = process.env.GEMINI_API_KEY?.trim();
const modelId = process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash";

if (!projectId || !clientEmail || !privateKey) {
  console.error(
    "Missing FIREBASE_ADMIN_PROJECT_ID / _CLIENT_EMAIL / _PRIVATE_KEY.\nRe-run with --env-file=.env.local."
  );
  process.exit(1);
}
if (!FROM_PATH && !geminiKey) {
  console.error("Missing GEMINI_API_KEY env var (not needed when using --from).");
  process.exit(1);
}

const app = initializeApp({
  credential: cert({ projectId, clientEmail, privateKey: privateKey.replace(/\\n/g, "\n") }),
  projectId,
  ...(bucketName ? { storageBucket: bucketName } : {}),
});
const db = getFirestore(app, DB_ID);
const bucket = bucketName ? getStorage(app).bucket() : null;
const genAI = geminiKey ? new GoogleGenAI({ apiKey: geminiKey }) : null;

const GENERIC_PREFIXES = [
  "new recording", "voice memo", "screen recording", "whatsapp audio", "whatsapp video",
  "downloads", "download", "videos", "video", "audios", "audio", "clips", "clip",
  "files", "file", "media", "tracks", "track", "voices", "voice", "recordings", "recording",
  "records", "record", "memos", "memo", "untitled", "sounds", "sound", "snaptik", "ssstik",
  "saveinsta", "tiktok", "episode", "lesson", "sample", "test", "part", "copy", "temp", "tmp",
  "img", "vid", "aud", "mov", "rec", "pxl", "dji", "ep",
];
const SUFFIX_RE = /^(?:[\s._-]|(?:\(\d+\))|(?:copy)|\d+|[0-9a-f]{4,}|(?:20\d{2}|19\d{2})[-_]?\d{2}[-_]?\d{2})*$/i;
const PURE_NUM_DATE_RE = /^[\d\s._:/()+-]+$/;
const RANDOM_TOKEN_RE = /^(?=.*\d)[A-Za-z0-9_-]{8,}$/;

function isGenericLessonName(name) {
  let s = String(name ?? "").trim().toLowerCase();
  if (!s) return true;
  s = s.replace(/\.(mp3|wav|m4a|aac|ogg|flac|mp4|webm|mov|srt)$/i, "").trim();
  if (!s || PURE_NUM_DATE_RE.test(s)) return true;
  s = s.replace(/^(?:copy\s+of\s+)+/i, "").trim();
  if (!s) return true;
  for (const prefix of GENERIC_PREFIXES) {
    if (!s.startsWith(prefix)) continue;
    const rest = s.slice(prefix.length);
    if (!rest) return true;
    if ((/^[\s._(-]/.test(rest) || /^\d/.test(rest)) && SUFFIX_RE.test(rest)) return true;
  }
  if (!s.includes(" ") && RANDOM_TOKEN_RE.test(s)) {
    const letters = s.replace(/[^a-z]/g, "");
    const digits = s.replace(/[^0-9]/g, "");
    if (digits.length >= 3 || letters.length <= 4) return true;
  }
  return false;
}

function extractExcerpt(raw) {
  if (!raw) return "";
  const lines = String(raw).replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  const kept = [];
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || /^\d+$/.test(line) || TIMESTAMP_LINE.test(line) || VTT_HEADER.test(line)) continue;
    const cleaned = line.replace(/<[^>]+>/g, " ").replace(/\{\\[^}]+\}/g, " ").replace(/\s+/g, " ").trim();
    if (cleaned) kept.push(cleaned);
  }
  const joined = kept.join(" ").replace(/\s+/g, " ").trim();
  if (joined.length <= MAX_EXCERPT_CHARS) return joined;
  const sliced = joined.slice(0, MAX_EXCERPT_CHARS);
  const lastSpace = sliced.lastIndexOf(" ");
  return (lastSpace > MAX_EXCERPT_CHARS * 0.6 ? sliced.slice(0, lastSpace) : sliced).trim();
}

function cleanSuggestedName(raw) {
  if (typeof raw !== "string") return "";
  let s = raw.replace(LONG_DASH_RE, ", ").replace(/,\s*([,.?!])/g, "$1").replace(/\s+/g, " ").trim();
  while (
    (s.startsWith('"') && s.endsWith('"')) ||
    (s.startsWith("'") && s.endsWith("'")) ||
    (s.startsWith("`") && s.endsWith("`"))
  ) {
    s = s.slice(1, -1).trim();
  }
  s = s.replace(/\.+$/, "").replace(/\s+/g, " ").trim();
  if (s.length <= MAX_NAME_CHARS) return s;
  const sliced = s.slice(0, MAX_NAME_CHARS);
  const lastSpace = sliced.lastIndexOf(" ");
  return (lastSpace > MAX_NAME_CHARS * 0.6 ? sliced.slice(0, lastSpace) : sliced).trim();
}

function uniquifyName(base, existingNames) {
  const t = base.trim();
  if (!t) return t;
  const taken = new Set(existingNames.map((n) => n.trim().toLowerCase()).filter(Boolean));
  if (!taken.has(t.toLowerCase())) return t;
  let n = 1;
  while (taken.has(`${t} (${n})`.toLowerCase())) n += 1;
  return `${t} (${n})`;
}

const NAMING_RULES = [
  "Write a short, specific English title (4 to 9 words) describing the clip's actual topic, like a YouTube video or podcast episode title.",
  "- Use sentence case: capitalize the first word, proper nouns, and acronyms (AI, US, UK, NASA).",
  '- Good examples: "How China\'s export machine is beating tariffs", "How to build extreme willpower", "The technology transforming China\'s factories".',
  "- Do not use quotes, trailing periods, numbering, file extensions, or em dashes.",
  '- Never use generic labels like "English lesson", "Listening practice", or "Conversation".',
];

const BATCH_SCHEMA = {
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

const SINGLE_SCHEMA = {
  type: Type.OBJECT,
  properties: { name: { type: Type.STRING } },
  required: ["name"],
};

function sliceToWav(inputPath, seconds) {
  const outputPath = path.join(os.tmpdir(), `rename-${randomUUID()}.wav`);
  return new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .setStartTime(0)
      .duration(seconds)
      .audioChannels(1)
      .audioFrequency(16000)
      .noVideo()
      .format("wav")
      .on("error", reject)
      .on("end", () => resolve(outputPath))
      .save(outputPath);
  });
}

function removeQuietly(filePath) {
  if (!filePath) return;
  try {
    unlinkSync(filePath);
  } catch {
    // ignore cleanup failures
  }
}

async function suggestBatch(items) {
  const prompt = [
    "You name English listening lessons from the opening of their transcript.",
    ...NAMING_RULES,
    "",
    "Transcripts:",
    ...items.map((it) => `[${it.id}] ${it.excerpt}`),
    "",
    'Return "items": one { "id", "name" } for every transcript above, with the exact same id.',
  ].join("\n");

  const res = await genAI.models.generateContent({
    model: modelId,
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    config: {
      responseMimeType: "application/json",
      responseSchema: BATCH_SCHEMA,
      temperature: 0.2,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      httpOptions: { timeout: 45_000 },
    },
  });
  const parsed = JSON.parse(res.text ?? "{}");
  const byId = new Map();
  for (const row of Array.isArray(parsed.items) ? parsed.items : []) {
    const id = typeof row?.id === "string" ? row.id.trim() : "";
    const name = cleanSuggestedName(row?.name);
    if (id && name && !byId.has(id)) byId.set(id, name);
  }
  return byId;
}

async function suggestFromClip(clip, currentName, lowMediaResolution) {
  const prompt = [
    "Listen to the opening of this English audio or video clip and give it a title.",
    ...NAMING_RULES,
    ...(currentName ? [`Current placeholder name (ignore if generic): "${currentName}"`] : []),
    "",
    'Return { "name": "..." }.',
  ].join("\n");

  const res = await genAI.models.generateContent({
    model: modelId,
    contents: [{ role: "user", parts: [{ text: prompt }, clip] }],
    config: {
      responseMimeType: "application/json",
      responseSchema: SINGLE_SCHEMA,
      temperature: 0.2,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      ...(lowMediaResolution ? { mediaResolution: MediaResolution.MEDIA_RESOLUTION_LOW } : {}),
      httpOptions: { timeout: 45_000 },
    },
  });
  const parsed = JSON.parse(res.text ?? "{}");
  return cleanSuggestedName(parsed.name);
}

function analysisAudioPath(uid, mediaPath) {
  const prefix = `users/${uid}/media/`;
  if (!mediaPath || !mediaPath.startsWith(prefix)) return null;
  const name = mediaPath.slice(prefix.length);
  if (!name || name.includes("/") || name.includes("..")) return null;
  return `users/${uid}/analysis-audio/${name}.flac`;
}

async function downloadAndSlice(uid, mediaPath) {
  if (!bucket || !ffmpegPath) throw new Error("Storage bucket or ffmpeg unavailable.");
  const ext = path.extname(mediaPath) || ".bin";
  const localSrc = path.join(os.tmpdir(), `rename-src-${randomUUID()}${ext}`);
  const copyPath = analysisAudioPath(uid, mediaPath);
  let wavPath = null;
  try {
    let downloaded = false;
    if (copyPath) {
      try {
        const [exists] = await bucket.file(copyPath).exists();
        if (exists) {
          await bucket.file(copyPath).download({ destination: localSrc });
          downloaded = true;
        }
      } catch {
        downloaded = false;
      }
    }
    if (!downloaded) {
      await bucket.file(mediaPath).download({ destination: localSrc });
    }
    wavPath = await sliceToWav(localSrc, AUDIO_SAMPLE_SECONDS);
    return readFileSync(wavPath);
  } finally {
    removeQuietly(wavPath);
    removeQuietly(localSrc);
  }
}

async function applyPlan(plan) {
  const byUid = new Map();
  for (const row of plan) {
    if (!row?.uid || !row?.id || !row?.newName) continue;
    if (row.newName.trim() === String(row.oldName ?? "").trim()) continue;
    const list = byUid.get(row.uid) ?? [];
    list.push(row);
    byUid.set(row.uid, list);
  }

  let updated = 0;
  for (const [uid, rows] of byUid) {
    const snap = await db.collection(`users/${uid}/lessons`).get();
    const allLessons = snap.docs
      .filter((d) => !d.get("isTrashed"))
      .map((d) => ({ id: d.id, name: String(d.get("name") ?? "") }));
    const changingIds = new Set(rows.map((r) => r.id));
    const taken = allLessons.filter((l) => !changingIds.has(l.id)).map((l) => l.name);
    const existingIds = new Set(allLessons.map((l) => l.id));

    for (const row of rows) {
      if (!existingIds.has(row.id)) {
        console.log(`  skip ${row.id}: lesson not found or trashed`);
        continue;
      }
      const cleaned = cleanSuggestedName(row.newName);
      if (!cleaned) continue;
      const finalName = uniquifyName(cleaned, taken);
      taken.push(finalName);
      console.log(`  ${row.oldName} -> ${finalName} (${row.source ?? "plan"})`);
      if (COMMIT) {
        await db.doc(`users/${uid}/lessons/${row.id}`).update({
          name: finalName,
          updatedAt: Date.now(),
        });
      }
      updated += 1;
    }
  }
  console.log(`\n${COMMIT ? "Renamed" : "Would rename"} ${updated} lesson(s).`);
}

console.log(`Project ${projectId} - ${COMMIT ? "COMMIT" : "dry run"}${FROM_PATH ? ` (from ${FROM_PATH})` : ` (model ${modelId})`}\n`);

if (FROM_PATH) {
  if (!existsSync(FROM_PATH)) {
    console.error(`File not found: ${FROM_PATH}`);
    process.exit(1);
  }
  const plan = JSON.parse(readFileSync(FROM_PATH, "utf8"));
  if (!Array.isArray(plan)) {
    console.error("Plan file must be a JSON array.");
    process.exit(1);
  }
  await applyPlan(plan);
  process.exit(0);
}

const uids = ONLY_UID
  ? [ONLY_UID]
  : (await db.collection("users").listDocuments()).map((ref) => ref.id);

const proposals = [];

for (const uid of uids) {
  const snap = await db.collection(`users/${uid}/lessons`).get();
  const active = snap.docs
    .filter((d) => !d.get("isTrashed"))
    .map((d) => ({ id: d.id, ...d.data() }));
  const targets = ALL ? active : active.filter((l) => isGenericLessonName(l.name));
  console.log(`users/${uid}: ${targets.length} target(s) of ${active.length} active lesson(s)`);
  if (targets.length === 0) continue;

  const textItems = [];
  const audioItems = [];

  for (const l of targets) {
    const contentSnap = await db.doc(`users/${uid}/lessons/${l.id}/content/main`).get();
    const rawText =
      (typeof contentSnap.data()?.transcriptText === "string" && contentSnap.data().transcriptText) ||
      (typeof l.transcriptText === "string" && l.transcriptText) ||
      "";
    const excerpt = extractExcerpt(rawText);
    if (excerpt.length >= MIN_EXCERPT_CHARS) {
      textItems.push({ id: l.id, currentName: String(l.name ?? ""), excerpt });
    } else if (!NO_AUDIO) {
      audioItems.push(l);
    } else {
      console.log(`  skip ${l.name} (no transcript, --no-audio)`);
    }
  }

  for (let i = 0; i < textItems.length; i += MAX_BATCH) {
    const chunk = textItems.slice(i, i + MAX_BATCH);
    try {
      const byId = await suggestBatch(chunk);
      for (const it of chunk) {
        const nextName = byId.get(it.id);
        if (nextName) {
          proposals.push({ uid, id: it.id, oldName: it.currentName, newName: nextName, source: "transcript" });
        } else {
          console.log(`  skip ${it.currentName} (no name returned)`);
        }
      }
    } catch (err) {
      console.error(`  batch failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  for (const l of audioItems) {
    const currentName = String(l.name ?? "");
    try {
      let nextName = "";
      let source = "audio";
      const videoId = typeof l.youtubeVideoId === "string" ? l.youtubeVideoId.trim() : "";
      if (YOUTUBE_VIDEO_ID.test(videoId)) {
        source = "youtube";
        const clip = {
          fileData: { fileUri: `https://www.youtube.com/watch?v=${videoId}`, mimeType: "video/*" },
          videoMetadata: { startOffset: "0.00s", endOffset: `${YOUTUBE_SAMPLE_SECONDS}.00s` },
        };
        nextName = await suggestFromClip(clip, currentName, true);
      } else if (typeof l.mediaPath === "string" && l.mediaPath) {
        const wav = await downloadAndSlice(uid, l.mediaPath);
        const clip = { inlineData: { mimeType: "audio/wav", data: wav.toString("base64") } };
        nextName = await suggestFromClip(clip, currentName, false);
      } else {
        console.log(`  skip ${currentName} (no transcript or audio)`);
        continue;
      }
      if (nextName) {
        proposals.push({ uid, id: l.id, oldName: currentName, newName: nextName, source });
      }
    } catch (err) {
      console.error(`  audio skip ${currentName}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}

if (OUT_PATH) {
  writeFileSync(OUT_PATH, JSON.stringify(proposals, null, 2) + "\n", "utf8");
  console.log(`\nSaved ${proposals.length} proposal(s) to ${OUT_PATH}`);
}

await applyPlan(proposals);
if (!COMMIT && proposals.length > 0 && !OUT_PATH) {
  console.log("Re-run with --commit to apply, or --out <file> to review and edit first.");
}
