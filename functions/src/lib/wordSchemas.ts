/** The JSON shapes wordSet and wordUse ask Gemini for. */
import { Type, type Schema } from "@google/genai";
import { USE_VERDICTS } from "./wordUse";

const STR = { type: Type.STRING };
const obj = (properties: Record<string, Schema>): Schema => ({ type: Type.OBJECT, properties, required: Object.keys(properties) });
const list = (items: Schema): Schema => ({ type: Type.ARRAY, items });

export const WORD_SET_SCHEMA = obj({
  base: STR,
  meaning: STR,
  forms: list(STR),
  partners: list(STR),
  near: obj({ word: STR, line: STR }),
  items: list(obj({ text: STR, fits: { type: Type.BOOLEAN }, why: STR })),
  situations: list(STR),
});

export const WORD_BLIND_SCHEMA = obj({ answers: list(obj({ n: { type: Type.INTEGER }, fits: { type: Type.STRING, enum: ["yes", "no", "unsure"] } })) });

export const WORD_USE_SCHEMA = obj({ verdict: { type: Type.STRING, enum: [...USE_VERDICTS] }, hint: STR, why: STR, example: STR, wrong: STR, right: STR });
