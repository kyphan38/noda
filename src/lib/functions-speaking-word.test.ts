import { describe, expect, it } from 'vitest';

import {
  normalizeShadowingAnalysis,
  ShadowingShapeError,
} from '../../functions/src/lib/normalizeShadowingAnalysis';
import {
  bandFor,
  normalizeSpeakingAssessment,
  overallScore,
  paceScore,
  scoreParts,
  SpeakingShapeError,
  splitWords,
} from '../../functions/src/lib/speakingScore';
import {
  checkWordRequest,
  cleanWord,
  parseWordCard,
  wordKey,
} from '../../functions/src/lib/wordCard';

describe('functions/src/lib/speakingScore', () => {
  it('scores pace within 0.85x-1.3x as 1 and falls to 0 at 0.5x and 2x', () => {
    expect(paceScore(4, 4)).toBe(1);
    expect(paceScore(5.2, 4)).toBe(1);
    expect(paceScore(2, 4)).toBe(0);
    expect(paceScore(8, 4)).toBe(0);
    expect(paceScore(0, 4)).toBe(0);
  });

  it('computes scoreParts, overallScore with and without checklist, and bandFor', () => {
    const withChecks = scoreParts({
      wordCount: 4,
      issues: [{ index: 1, kind: 'mispronounced', heard: 'dis', tip: 'touch tongue' }],
      checks: [
        { id: 0, result: 'yes' },
        { id: 1, result: 'partly' },
      ],
      criteria: { clarity: 5, stress: 5, intonation: 5 },
      learnerSeconds: 4,
      referenceSeconds: 4,
    });
    expect(withChecks.words).toBeCloseTo(1 - 0.6 / 4);
    expect(withChecks.sounds).toBeCloseTo(0.75);
    expect(withChecks.delivery).toBe(1);
    expect(overallScore(withChecks)).toBe(87);
    expect(bandFor(87)).toBe('great');
    expect(bandFor(70)).toBe('good');
    expect(bandFor(60)).toBe('practice');

    const withoutChecks = { ...withChecks, sounds: null };
    expect(overallScore(withoutChecks)).toBe(91);
  });

  it('normalizes speaking assessment, drops duplicate/word-issue fixes, and scrubs em dashes', () => {
    const emDash = String.fromCharCode(0x2014);
    const words = splitWords('Play this song now.');
    const norm = normalizeSpeakingAssessment(
      {
        criteria: { clarity: 4.8, stress: 3.2, intonation: 9 },
        wordIssues: [
          { index: 1, kind: 'mispronounced', heard: 'dis', tip: `use th${emDash}not d` },
          { index: 1, kind: 'missing', heard: 'dup', tip: 'duplicate ignored' },
          { index: 99, kind: 'missing', heard: '', tip: 'out of range' },
        ],
        checks: [{ id: 0, result: 'yes' }],
        delivery: [
          { aspect: 'intonation', text: 'now', why: 'ignored because intonation clamped to 5' },
          { aspect: 'stress', text: 'SONG', why: 'stress content noun' },
        ],
        fixes: [
          { text: 'this song', why: 'dropped because "this" is already a word issue' },
          { text: 'play now', why: `link smoothly${emDash}keep voice going` },
        ],
      },
      words,
      2,
    );

    expect(norm.criteria).toEqual({ clarity: 5, stress: 3, intonation: 5 });
    expect(norm.issues).toEqual([{ index: 1, kind: 'mispronounced', heard: 'dis', tip: 'use th, not d' }]);
    expect(norm.checks).toEqual([
      { id: 0, result: 'yes' },
      { id: 1, result: 'no' },
    ]);
    expect(norm.delivery).toEqual([{ aspect: 'stress', text: 'SONG', why: 'stress content noun' }]);
    expect(norm.fixes).toEqual([{ text: 'play now', why: 'link smoothly, keep voice going' }]);

    expect(() => normalizeSpeakingAssessment(null, words, 1)).toThrow(SpeakingShapeError);
  });
});

describe('functions/src/lib/wordCard', () => {
  it('cleans punctuation, validates requests, hashes word+sentence, and parses cards', () => {
    expect(cleanWord('  “Prepare,” ')).toBe('prepare');
    const req = checkWordRequest({ word: 'Prepare!', sentence: '  Time   to prepare. ' });
    expect(req).toEqual({ word: 'prepare', sentence: 'Time to prepare.' });
    expect(wordKey(req)).toMatch(/^prepare__[0-9a-f]{12}$/);
    expect(() => checkWordRequest({ word: '123', sentence: 'Time to prepare.' })).toThrow('Bad word.');

    const card = parseWordCard(
      JSON.stringify({ ipa: '/prɪˈper/', partOfSpeech: 'Verb', meaning: 'Get ready beforehand.' }),
      'prepare',
    );
    expect(card).toEqual({
      word: 'prepare',
      ipa: '/prɪˈper/',
      partOfSpeech: 'verb',
      meaning: 'Get ready beforehand.',
    });
  });
});

describe('functions/src/lib/normalizeShadowingAnalysis', () => {
  it('guards transcript fidelity, repairs weak content words, and caps rhythm notes', () => {
    const out = normalizeShadowingAnalysis(
      {
        chunks: [
          {
            tone: 'fall',
            toneStrength: 'strong',
            tokens: [
              { w: 'Get', display: 'GET', level: 'strong', linked: true },
              { w: 'to', display: 'to', level: 'weak' },
              { w: 'work.', display: 'WORK-now', level: 'weak' },
            ],
          },
        ],
        notes: [
          { type: 'rhythm', text: 'ignored', sounds: 'ignored', ipa: '', why: 'Keep steady beat.' },
          { type: 'rhythm', text: 'extra', sounds: '', ipa: '', why: 'Dropped second rhythm note.' },
          { type: 'reduction', text: 'to work', via: 'to work', sounds: 'tuh WERK', ipa: '/tə wɜːrk/', why: 'Reduce to.' },
        ],
      },
      'Get to work.',
    );

    // Content word "work." cannot stay weak; drifted display "WORK-now" falls back to "work.".
    expect(out.chunks[0].tokens[2]).toEqual({ w: 'work.', display: 'work.', level: 'normal' });
    // Sound notes come first, rhythm note last, duplicate via dropped.
    expect(out.notes.map((n) => n.type)).toEqual(['reduction', 'rhythm']);
    expect(out.notes[0].via).toBeUndefined();

    expect(() =>
      normalizeShadowingAnalysis(
        { chunks: [{ tone: 'fall', tokens: [{ w: 'Wrong', level: 'normal' }] }] },
        'Get to work.',
      ),
    ).toThrow(ShadowingShapeError);
  });
});
