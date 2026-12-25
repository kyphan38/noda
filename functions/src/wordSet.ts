/**
 * Word set: makes the practice of one kept word and saves it on the word. A word that is
 * still being learned when its questions are used up gets new ones; the old ones stay if that fails.
 * A second call answers the sentences without seeing the answers; only the ones
 * both agree on stay.
 */
import { HttpsError, onCall } from "firebase-functions/v2/https";

import { askJson, failWith, openVocab, VOCAB_OPTIONS } from "./lib/vocabCall";
import { WORD_BLIND_SCHEMA, WORD_SET_SCHEMA } from "./lib/wordSchemas";
import { agreeItems, buildBlindPrompt, buildWordSetPrompt, checkWordSource, enoughItems, freshSet, isUsedUp, parseWordSet, WordShapeError, type WordSet } from "./lib/wordSet";
import { findInternalData } from "./shared/safety/internal-data";

export const wordSet = onCall(VOCAB_OPTIONS, async (request): Promise<WordSet> => {
  const o = await openVocab(request);
  const old = o.doc.set;
  if (old && !isUsedUp(old, o.doc.asked)) return old;
  let src;
  try {
    src = checkWordSource(o.doc);
  } catch (e) {
    throw new HttpsError("invalid-argument", e instanceof Error ? e.message : "Bad word.");
  }
  const found = findInternalData(`${src.word}\n${src.sentence}\n${src.meaning ?? ""}`);
  if (found.length > 0) throw new HttpsError("invalid-argument", `Remove ${found.join(", ")} first.`);
  try {
    const draft = await askJson(o, "wordSet", buildWordSetPrompt(src, old), WORD_SET_SCHEMA, 0.4, (raw) => {
      const made = parseWordSet(raw, src.word);
      return old ? freshSet(made, old) : made;
    });
    const items = await askJson(o, "wordBlind", buildBlindPrompt(draft), WORD_BLIND_SCHEMA, 0, (raw) => agreeItems(raw, draft.items));
    if (!enoughItems(items)) throw new WordShapeError("Unclear sentences.");
    const set = { ...draft, items, from: o.doc.asked ?? 0 };
    // Fails when the word was dropped meanwhile: then there is nothing to keep.
    await o.ref.update({ set });
    return set;
  } catch (e) {
    return failWith("wordSet", e);
  }
});
