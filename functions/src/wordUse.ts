/** Word use: did the learner use a kept word well in their own sentence? Says why, never rewrites it. */
import { HttpsError, onCall } from "firebase-functions/v2/https";

import { askJson, failWith, openVocab, VOCAB_OPTIONS } from "./lib/vocabCall";
import { WORD_USE_SCHEMA } from "./lib/wordSchemas";
import { buildWordUsePrompt, checkUseSentence, parseWordUse, type WordUse } from "./lib/wordUse";
import { findInternalData } from "./shared/safety/internal-data";

export const wordUse = onCall(VOCAB_OPTIONS, async (request): Promise<WordUse> => {
  const o = await openVocab(request);
  const { set } = o.doc;
  const d = request.data as { situation?: unknown; sentence?: unknown };
  const situation = typeof d.situation === "number" ? set?.situations[d.situation] : undefined;
  if (!set || !situation) throw new HttpsError("failed-precondition", "This word is not ready yet.");
  let sentence: string;
  try {
    sentence = checkUseSentence(d.sentence, set.forms);
  } catch (e) {
    throw new HttpsError("invalid-argument", e instanceof Error ? e.message : "Bad sentence.");
  }
  const found = findInternalData(sentence);
  if (found.length > 0) throw new HttpsError("invalid-argument", `Remove ${found.join(", ")} first.`);
  try {
    const prompt = buildWordUsePrompt({ word: set.base, meaning: set.meaning, forms: set.forms, situation, sentence });
    return await askJson(o, "wordUse", prompt, WORD_USE_SCHEMA, 0, (raw) => parseWordUse(raw, { sentence, forms: set.forms }));
  } catch (e) {
    return failWith("wordUse", e);
  }
});
