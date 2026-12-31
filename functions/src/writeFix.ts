/** Write fix: is the learner's own new version of a sentence correct? Marks what is left, never rewrites it. */
import { HttpsError, onCall } from "firebase-functions/v2/https";

import { askJson, failWith, openUser, VOCAB_OPTIONS } from "./lib/vocabCall";
import type { WriteMark } from "./lib/writeCheck";
import { WRITE_FIX_SCHEMA } from "./lib/writeCheckSchema";
import { buildWriteFixPrompt, checkFixRequest, parseWriteFix, type FixRequest } from "./lib/writeFix";
import { findInternalData } from "./shared/safety/internal-data";

export const writeFix = onCall(VOCAB_OPTIONS, async (request): Promise<{ marks: WriteMark[] }> => {
  const o = await openUser(request);
  let req: FixRequest;
  try {
    req = checkFixRequest(request.data);
  } catch (e) {
    throw new HttpsError("invalid-argument", e instanceof Error ? e.message : "Bad request.");
  }
  const found = findInternalData([req.task, req.before, req.answer, req.sentence].join("\n"));
  if (found.length > 0) throw new HttpsError("invalid-argument", `Remove ${found.join(", ")} first.`);
  try {
    return { marks: await askJson(o, "writeFix", buildWriteFixPrompt(req), WRITE_FIX_SCHEMA, 0, (raw) => parseWriteFix(raw, req.sentence)) };
  } catch (e) {
    return failWith("writeFix", e);
  }
});
