/** The JSON shape writeCheck asks Gemini for. No field can hold a whole rewritten text, on purpose. */
import { Type, type Schema } from "@google/genai";
import { WRITE_PATTERNS } from "./writeCheck";

const STR = { type: Type.STRING };
const INT = { type: Type.INTEGER };
const list = (properties: Record<string, Schema>): Schema => ({
  type: Type.ARRAY,
  items: { type: Type.OBJECT, properties, required: Object.keys(properties) },
});

export const WRITE_CHECK_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    marks: list({ sentence: INT, quote: STR, right: STR, hint: STR, why: STR, pattern: { type: Type.STRING, enum: [...WRITE_PATTERNS] } }),
    polish: list({ sentence: INT, better: STR, why: STR }),
    gaps: list({ vi: STR, en: STR, example: STR }),
    order: STR,
    question: STR,
    good: STR,
  },
  required: ["marks", "polish", "gaps", "order", "question", "good"],
};
