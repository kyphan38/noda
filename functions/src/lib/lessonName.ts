/**
 * Pure helpers for suggesting short English lesson titles from a transcript
 * excerpt or audio sample. No firebase-admin or @google/genai imports, so
 * root unit tests and upkeep/ai-evals can import it directly.
 */

import { noLongDash } from "./text";

/** Most items accepted in one call. Keep in sync with SUGGEST_LESSON_NAMES_BATCH in src/lib/lessonName.ts. */
export const MAX_NAME_BATCH = 15;
/** Cap audio-only fallbacks per call so one request stays well inside its timeout. */
export const MAX_AUDIO_ITEMS = 3;
export const MAX_EXCERPT_CHARS = 2400;
export const MIN_EXCERPT_CHARS = 30;
export const MAX_NAME_CHARS = 100;
export const AUDIO_SAMPLE_SECONDS = 45;
export const YOUTUBE_SAMPLE_SECONDS = 60;

export interface SuggestNameInput {
  id: string;
  lessonId?: string;
  excerpt?: string;
  currentName?: string;
}

export interface SuggestNameRequest {
  items: SuggestNameInput[];
}

export interface SuggestNameResult {
  id: string;
  name: string | null;
  reason?: string;
}

const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const TIMESTAMP_LINE = /\d{1,2}:\d{2}:\d{2}[.,]\d{3}\s*-->\s*\d{1,2}:\d{2}:\d{2}[.,]\d{3}/;
const VTT_HEADER = /^(WEBVTT|NOTE|STYLE|REGION)\b/i;

/**
 * Strips SRT/VTT cue numbers, timestamps, headers, and inline tags, then
 * trims to `maxChars` without splitting the final word when possible.
 */
export function extractTranscriptExcerpt(raw: string, maxChars = MAX_EXCERPT_CHARS): string {
  if (!raw) return "";
  const lines = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  const kept: string[] = [];
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (/^\d+$/.test(line)) continue;
    if (TIMESTAMP_LINE.test(line)) continue;
    if (VTT_HEADER.test(line)) continue;
    const cleaned = line
      .replace(/<[^>]+>/g, " ")
      .replace(/\{\\[^}]+\}/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (cleaned) kept.push(cleaned);
  }
  const joined = kept.join(" ").replace(/\s+/g, " ").trim();
  if (joined.length <= maxChars) return joined;
  const sliced = joined.slice(0, maxChars);
  const lastSpace = sliced.lastIndexOf(" ");
  return (lastSpace > maxChars * 0.6 ? sliced.slice(0, lastSpace) : sliced).trim();
}

export function checkSuggestNamesRequest(data: unknown): SuggestNameRequest {
  const d = (data ?? {}) as Record<string, unknown>;
  const rawItems = Array.isArray(d.items) ? d.items : [];
  if (rawItems.length === 0 || rawItems.length > MAX_NAME_BATCH) {
    throw new Error(`Send between 1 and ${MAX_NAME_BATCH} items.`);
  }
  const seen = new Set<string>();
  const items: SuggestNameInput[] = rawItems.map((raw) => {
    const r = (raw ?? {}) as Record<string, unknown>;
    const id = typeof r.id === "string" ? r.id.trim() : "";
    if (!ID_PATTERN.test(id) || seen.has(id)) throw new Error("Bad item id.");
    seen.add(id);

    const lessonId = typeof r.lessonId === "string" ? r.lessonId.trim() : undefined;
    const excerptRaw = typeof r.excerpt === "string" ? r.excerpt : undefined;
    const excerpt = excerptRaw !== undefined ? extractTranscriptExcerpt(excerptRaw) : undefined;
    const currentName =
      typeof r.currentName === "string" ? r.currentName.trim().slice(0, 120) : undefined;

    if (lessonId !== undefined && !ID_PATTERN.test(lessonId)) throw new Error("Bad lesson id.");
    if (!lessonId && (!excerpt || !excerpt.trim())) {
      throw new Error("Each item needs a lessonId or transcript excerpt.");
    }
    return {
      id,
      ...(lessonId ? { lessonId } : {}),
      ...(excerpt ? { excerpt } : {}),
      ...(currentName ? { currentName } : {}),
    };
  });
  return { items };
}

/** Cleans a model-produced title: removes quotes, trailing periods, long dashes, caps length. */
export function cleanSuggestedName(raw: unknown): string {
  if (typeof raw !== "string") return "";
  let s = noLongDash(raw).replace(/\s+/g, " ").trim();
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

const NAMING_RULES = [
  "Write a short, specific English title (4 to 9 words) describing the clip's actual topic, like a YouTube video or podcast episode title.",
  "- Use sentence case: capitalize the first word, proper nouns, and acronyms (AI, US, UK, NASA).",
  "- Good examples: \"How China's export machine is beating tariffs\", \"How to build extreme willpower\", \"The technology transforming China's factories\".",
  "- Do not use quotes, trailing periods, numbering, file extensions, or em dashes.",
  "- Never use generic labels like \"English lesson\", \"Listening practice\", or \"Conversation\".",
];

export function buildBatchNamePrompt(
  items: readonly { id: string; excerpt: string; currentName?: string }[]
): string {
  const lines = [
    "You name English listening lessons from the opening of their transcript.",
    ...NAMING_RULES,
    "",
    "Transcripts:",
  ];
  for (const it of items) {
    lines.push(`[${it.id}] ${it.excerpt}`);
  }
  lines.push(
    "",
    'Return "items": one { "id", "name" } for every transcript above, with the exact same id.'
  );
  return lines.join("\n");
}

export function buildAudioNamePrompt(currentName?: string): string {
  const lines = [
    "Listen to the opening of this English audio or video clip and give it a title.",
    ...NAMING_RULES,
  ];
  if (currentName) {
    lines.push(`Current placeholder name (ignore if generic): "${currentName}"`);
  }
  lines.push("", 'Return { "name": "..." }.');
  return lines.join("\n");
}

/** Parses batch JSON into titles in the requested id order; throws if any id is missing or empty. */
export function parseBatchNames(
  raw: string | undefined,
  ids: readonly string[]
): { id: string; name: string }[] {
  const d = JSON.parse(raw ?? "") as { items?: unknown };
  const list = Array.isArray(d.items) ? d.items : [];
  const byId = new Map<string, string>();
  for (const item of list) {
    const r = (item ?? {}) as Record<string, unknown>;
    const id = typeof r.id === "string" ? r.id.trim() : "";
    const name = cleanSuggestedName(r.name);
    if (id && name && !byId.has(id)) byId.set(id, name);
  }
  const out = ids.map((id) => ({ id, name: byId.get(id) ?? "" }));
  if (out.some((x) => !x.name)) throw new Error("Incomplete lesson name list.");
  return out;
}

/** Parses a single-item audio/video title JSON; throws if empty. */
export function parseAudioName(raw: string | undefined): string {
  const d = JSON.parse(raw ?? "") as { name?: unknown };
  const name = cleanSuggestedName(d.name);
  if (!name) throw new Error("Empty lesson name.");
  return name;
}
