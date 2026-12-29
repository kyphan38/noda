import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  SHADOWING_ANALYSIS_FUNCTION_NAME,
  SHADOWING_MAX_NOTES,
  SHADOWING_MAX_RHYTHM_NOTES,
  SPEAKING_CHECK_FUNCTION_NAME,
  TALK_HINT_FUNCTION_NAME,
  TALK_SPEAK_FUNCTION_NAME,
  TALK_SPEECH_FUNCTION_NAME,
  TALK_TOPIC_FUNCTION_NAME,
  TALK_TURN_FUNCTION_NAME,
  TALK_WRAP_FUNCTION_NAME,
  WORD_SET_FUNCTION_NAME,
  WORD_USE_FUNCTION_NAME,
  WRITE_CHECK_FUNCTION_NAME,
  SUGGEST_LESSON_NAMES_FUNCTION_NAME,
} from '@/constants';
import { DB_ID } from '@/lib/firebase-db-id';

const ROOT = process.cwd();

describe('client <-> Cloud Functions parity', () => {
  it('exports every client callable function name from functions/src/index.ts', () => {
    const indexSrc = readFileSync(path.join(ROOT, 'functions/src/index.ts'), 'utf8');
    const names = [
      SHADOWING_ANALYSIS_FUNCTION_NAME,
      SPEAKING_CHECK_FUNCTION_NAME,
      TALK_TOPIC_FUNCTION_NAME,
      TALK_TURN_FUNCTION_NAME,
      TALK_WRAP_FUNCTION_NAME,
      TALK_HINT_FUNCTION_NAME,
      TALK_SPEECH_FUNCTION_NAME,
      TALK_SPEAK_FUNCTION_NAME,
      WRITE_CHECK_FUNCTION_NAME,
      WORD_SET_FUNCTION_NAME,
      WORD_USE_FUNCTION_NAME,
      SUGGEST_LESSON_NAMES_FUNCTION_NAME,
    ];
    for (const name of names) {
      expect(indexSrc).toMatch(new RegExp(`export\\s*\\{\\s*${name}\\s*\\}`));
    }
  });

  it('keeps Firestore DB_ID and shadowing note caps in sync between src/ and functions/', () => {
    const analyzeSrc = readFileSync(path.join(ROOT, 'functions/src/analyzeShadowingPattern.ts'), 'utf8');
    expect(analyzeSrc).toContain(`"${DB_ID}"`);

    const normSrc = readFileSync(path.join(ROOT, 'functions/src/lib/normalizeShadowingAnalysis.ts'), 'utf8');
    expect(normSrc).toContain(`const MAX_NOTES = ${SHADOWING_MAX_NOTES};`);
    expect(normSrc).toContain(`const MAX_RHYTHM_NOTES = ${SHADOWING_MAX_RHYTHM_NOTES};`);
  });
});
