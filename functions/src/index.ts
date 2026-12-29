/**
 * Cloud Functions entry point.
 *
 * See /Users/kyphan/.claude/plans/ok-v-y-b-y-gi-delegated-garden.md for the
 * full staged plan.
 */

import { getApps, initializeApp } from "firebase-admin/app";

if (!getApps().length) {
  initializeApp();
}

export { analyzeShadowingPattern } from "./analyzeShadowingPattern";
export { onLessonDeleted } from "./onLessonDeleted";
export { assessSpeaking } from "./assessSpeaking";
export { defineWord } from "./defineWord";
export { translateSentences } from "./translateSentences";
export { talkTopic } from "./talkTopic";
export { talkTurn } from "./talkTurn";
export { talkWrap } from "./talkWrap";
export { talkHint } from "./talkHint";
export { talkSpeech } from "./talkSpeech";
export { talkSpeak } from "./talkSpeak";
export { writeCheck } from "./writeCheck";
export { writeFix } from "./writeFix";
export { wordSet } from "./wordSet";
export { wordUse } from "./wordUse";
export { suggestLessonNames } from "./suggestLessonNames";
