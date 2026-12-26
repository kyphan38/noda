/** The JSON shape writeCheck asks Gemini for. No field can hold a whole rewritten text, on purpose. */
import { Type, type Schema } from "@google/genai";
import { WRITE_PATTERNS } from "./writeCheck";

const STR = { type: Type.STRING };
const INT = { type: Type.INTEGER };
const BOOL = { type: Type.BOOLEAN };
const list = (properties: Record<string, Schema>): Schema => ({
  type: Type.ARRAY,
  items: { type: Type.OBJECT, properties, required: Object.keys(properties) },
});

const MARKS = list({ sentence: INT, quote: STR, right: STR, hint: STR, why: STR, pattern: { type: Type.STRING, enum: [...WRITE_PATTERNS] } });

export const WRITE_FIX_SCHEMA: Schema = { type: Type.OBJECT, properties: { marks: MARKS }, required: ["marks"] };

export const WRITE_CHECK_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    marks: MARKS,
    polish: list({ sentence: INT, better: STR, why: STR }),
    gaps: list({ vi: STR, en: STR, example: STR }),
    goals: list({ goal: INT, met: BOOL, ask: STR }),
    facts: list({ quote: STR, task: STR }),
    order: STR,
    question: STR,
    good: STR,
  },
  required: ["marks", "polish", "gaps", "goals", "facts", "order", "question", "good"],
};
