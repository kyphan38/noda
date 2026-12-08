import * as fs from "fs";
import * as path from "path";
import type { ReportEntry } from "../helpers.js";
import { parseTranscript } from "../../../src/lib/utils.js";
import {
  findActiveSentence,
  findTimingIssues,
  maskPattern,
  realSrtPath,
  unitCheck,
} from "./helpers.js";

export function runEdgeAndOrphanChecks(report: ReportEntry[]) {
  // ── Micro-duration and edge case detection ────────────────────────────────

  console.log('\n─── 15. Edge Cases ───');

  unitCheck(report, '15an. Detection: finds micro-duration sentences', () => {
    const srt = [
      '1', '00:00:00,000 --> 00:00:02,000', 'Normal length here', '',
      '2', '00:00:02,000 --> 00:00:02,100', 'Tiny', '',
      '3', '00:00:02,100 --> 00:00:04,000', 'Normal again here too',
    ].join('\n');
    const sentences = parseTranscript(srt);
    const micro = sentences.filter(s => (s.end - s.start) < 0.3);
    if (micro.length !== 1 || micro[0].id !== 2)
      throw new Error(`Expected line 2 as micro, got ${micro.map(s => s.id).join(',')}`);
    return true;
  });

  unitCheck(report, '15ao. parseTranscript: IDs match SRT block numbers', () => {
    const srt = [
      '5', '00:00:00,000 --> 00:00:01,000', 'First block.', '',
      '10', '00:00:01,000 --> 00:00:02,000', 'Second block.', '',
      '23', '00:00:02,000 --> 00:00:03,000', 'Third block.',
    ].join('\n');
    const result = parseTranscript(srt);
    if (result[0].id !== 5) throw new Error(`Expected id 5, got ${result[0].id}`);
    if (result[1].id !== 10) throw new Error(`Expected id 10, got ${result[1].id}`);
    if (result[2].id !== 23) throw new Error(`Expected id 23, got ${result[2].id}`);
    return true;
  });

  unitCheck(report, '15ao2. maskPattern: handles Unicode modifier letter U+02BC', () => {
    const withModifier = maskPattern('Switzerlandʼs trains');
    const expected = maskPattern('switzerlands trains');
    if (withModifier !== expected)
      throw new Error(`Modifier letter mask "${withModifier}" differs from plain "${expected}" - maskPattern and normalizeDictationTarget disagree`);
    if (withModifier !== '************ ******')
      throw new Error(`Expected "************ ******", got "${withModifier}"`);
    return true;
  });

  if (fs.existsSync(realSrtPath)) {
    const srtContent = fs.readFileSync(realSrtPath, 'utf8');
    const sentences = parseTranscript(srtContent);

    unitCheck(report, '15ao3. Real SRT: last sentence ends within audio duration', () => {
      const last = sentences[sentences.length - 1];
      // Audio is 43:05 = 2585 seconds
      if (last.end > 2590)
        throw new Error(`Last sentence ends at ${last.end.toFixed(1)}s, exceeds audio duration (~2585s)`);
      const duration = last.end - last.start;
      if (duration <= 0) throw new Error(`Last sentence has invalid duration: ${duration.toFixed(3)}s`);
      if (duration > 30) throw new Error(`Last sentence duration ${duration.toFixed(1)}s is suspiciously long`);
      return true;
    });

    unitCheck(report, '15ao4. Real SRT: IDs are sequential 1..N', () => {
      for (let i = 0; i < sentences.length; i++) {
        if (sentences[i].id !== i + 1)
          throw new Error(`Sentence at index ${i} has id ${sentences[i].id}, expected ${i + 1}`);
      }
      return true;
    });
  }

  // ── Word-presence and word-count regression guards ─────────────────────────
  // Uses a committed fixture so these tests run on any machine (no audio/ dependency).

  console.log('\n─── 15. Word-Presence Regression ───');

  const excerptPath = path.join(process.cwd(), 'scripts', 'fixtures', 'switzerland-excerpt.srt');
  const excerptContent = fs.readFileSync(excerptPath, 'utf8');
  const excerptSentences = parseTranscript(excerptContent);
  const excerptText = excerptSentences.map(s => s.text).join('\n');

  unitCheck(report, '15aq. Excerpt: previously-dropped short words are present', () => {
    const required: [string, string][] = [
      ['A few months ago', 'word "A" was dropped by dedupe_words'],
      ['I asked the people', 'word "I" was dropped by dedupe_words'],
      ["I'm an American who", 'word "an" was dropped by dedupe_words'],
      ["how it's designed", 'word "how" was dropped by dedupe_words'],
      ['my first item of business', 'word "my" was dropped by dedupe_words'],
    ];
    const missing = required.filter(([phrase]) => !excerptText.includes(phrase));
    if (missing.length > 0)
      throw new Error(`${missing.length} known short words missing from excerpt:\n${missing.map(([p, reason]) => `  "${p}" - ${reason}`).join('\n')}`);
    return true;
  });

  unitCheck(report, '15ar. Excerpt: no negative durations', () => {
    const bad = excerptSentences.filter(s => s.end < s.start);
    if (bad.length > 0)
      throw new Error(`${bad.length} sentences with negative duration: ${bad.map(s => `Line ${s.id}`).join(', ')}`);
    return true;
  });

  unitCheck(report, '15as. Excerpt: no overlapping timestamps', () => {
    const issues = findTimingIssues(excerptSentences).filter(i => i.type === 'overlap');
    if (issues.length > 0)
      throw new Error(`${issues.length} overlaps:\n${issues.slice(0, 5).map(i => i.message).join('\n')}`);
    return true;
  });

  unitCheck(report, '15at. Excerpt: start times are monotonically increasing', () => {
    const violations: string[] = [];
    for (let i = 1; i < excerptSentences.length; i++) {
      if (excerptSentences[i].start < excerptSentences[i - 1].start)
        violations.push(`Line ${excerptSentences[i].id} starts before line ${excerptSentences[i - 1].id}`);
    }
    if (violations.length > 0)
      throw new Error(`${violations.length} out-of-order:\n${violations.join('\n')}`);
    return true;
  });

  unitCheck(report, '15au. Excerpt: IDs are sequential 1..N', () => {
    for (let i = 0; i < excerptSentences.length; i++) {
      if (excerptSentences[i].id !== i + 1)
        throw new Error(`Index ${i} has id ${excerptSentences[i].id}, expected ${i + 1}`);
    }
    return true;
  });

  if (fs.existsSync(realSrtPath)) {
    const srtContent = fs.readFileSync(realSrtPath, 'utf8');
    const sentences = parseTranscript(srtContent);

    unitCheck(report, '15av. Real SRT: total word count above safe threshold', () => {
      const totalWords = sentences.reduce(
        (sum, s) => sum + s.text.split(/\s+/).filter(w => w).length, 0,
      );
      if (totalWords < 5900)
        throw new Error(`Total word count ${totalWords} is below 5900 - pipeline may be dropping words`);
      return true;
    });
  }

  // ── Forward-merge orphan and --no-refine regression guards ────────────────

  console.log('\n─── 15. Forward-Merge Orphan Guards ───');

  unitCheck(report, '15aw. Orphan detection: finds short block before silence gap', () => {
    // Simulates the bug where Whisper places "A few" at 29s (silence) and
    // "months ago..." at 37s (speech). The detector should flag this pattern.
    const srt = [
      '1', '00:00:28,120 --> 00:00:28,630', 'planet.', '',
      '2', '00:00:29,740 --> 00:00:30,800', 'A few', '',
      '3', '00:00:37,700 --> 00:00:39,060', 'months ago, I asked the people',
    ].join('\n');
    const sentences = parseTranscript(srt);
    let orphanFound = false;
    for (let i = 0; i < sentences.length - 1; i++) {
      const s = sentences[i];
      const next = sentences[i + 1];
      const words = s.text.split(/\s+/).filter(w => w).length;
      const gap = next.start - s.end;
      if (words < 3 && gap > 2.0) orphanFound = true;
    }
    if (!orphanFound)
      throw new Error('Expected to detect orphan "A few" block before 6.9s gap');
    return true;
  });

  unitCheck(report, '15ax. Orphan guard: short block WITHOUT gap is valid', () => {
    // Short blocks that are NOT followed by a silence gap are normal
    // (e.g. "It's smooth." followed immediately by "It's quiet.").
    const srt = [
      '1', '00:00:02,680 --> 00:00:03,540', "It's smooth.", '',
      '2', '00:00:03,960 --> 00:00:04,680', "It's quiet.", '',
      '3', '00:00:05,400 --> 00:00:06,860', 'And then you just arrive.',
    ].join('\n');
    const sentences = parseTranscript(srt);
    if (sentences.length !== 3)
      throw new Error(`Expected 3 sentences, got ${sentences.length}`);
    if (sentences[0].text !== "It's smooth.")
      throw new Error(`Line 1 should be "It's smooth.", got "${sentences[0].text}"`);
    return true;
  });

  if (fs.existsSync(realSrtPath)) {
    const srtContent = fs.readFileSync(realSrtPath, 'utf8');
    const sentences = parseTranscript(srtContent);

    unitCheck(report, '15ay. Real SRT: no orphan blocks before silence gaps', () => {
      const orphans: string[] = [];
      for (let i = 0; i < sentences.length - 1; i++) {
        const s = sentences[i];
        const next = sentences[i + 1];
        const words = s.text.split(/\s+/).filter(w => w).length;
        const gap = next.start - s.end;
        if (words < 3 && gap > 2.0)
          orphans.push(`Line ${s.id}: "${s.text}" (${words}w) → ${gap.toFixed(1)}s gap`);
      }
      if (orphans.length > 0)
        throw new Error(`${orphans.length} orphan blocks before silence gaps:\n${orphans.slice(0, 5).join('\n')}`);
      return true;
    });
  }

  const noRefineSrtPath = path.join(process.cwd(), 'scripts', 'fixtures', 'switzerland-no-refine.srt');
  if (fs.existsSync(noRefineSrtPath)) {
    const nrContent = fs.readFileSync(noRefineSrtPath, 'utf8');
    const nrSentences = parseTranscript(nrContent);

    unitCheck(report, '15az. No-refine SRT: structurally valid (no overlaps, no negatives)', () => {
      const issues = findTimingIssues(nrSentences);
      const structural = issues.filter(i => i.type === 'overlap' || i.type === 'negative-duration');
      if (structural.length > 0)
        throw new Error(`${structural.length} structural issues in no-refine SRT:\n${structural.slice(0, 5).map(i => i.message).join('\n')}`);
      return true;
    });

    unitCheck(report, '15ba. No-refine SRT: no orphan blocks before silence gaps', () => {
      const orphans: string[] = [];
      for (let i = 0; i < nrSentences.length - 1; i++) {
        const s = nrSentences[i];
        const next = nrSentences[i + 1];
        const words = s.text.split(/\s+/).filter(w => w).length;
        const gap = next.start - s.end;
        if (words < 3 && gap > 2.0)
          orphans.push(`Line ${s.id}: "${s.text}" (${words}w) → ${gap.toFixed(1)}s gap`);
      }
      if (orphans.length > 0)
        throw new Error(`${orphans.length} orphan blocks in no-refine SRT:\n${orphans.slice(0, 5).join('\n')}`);
      return true;
    });

    unitCheck(report, '15bb. No-refine SRT: key phrases present', () => {
      const allText = nrSentences.map(s => s.text).join('\n');
      const required = ['A few months ago', 'I asked the people'];
      const missing = required.filter(p => !allText.includes(p));
      if (missing.length > 0)
        throw new Error(`Missing phrases in no-refine SRT: ${missing.join(', ')}`);
      return true;
    });
  }

  unitCheck(report, '15ap. Matching: rapid seek across multiple boundaries', () => {
    const srt = [
      '1', '00:00:00,000 --> 00:00:01,000', 'A', '',
      '2', '00:00:01,000 --> 00:00:02,000', 'B', '',
      '3', '00:00:02,000 --> 00:00:03,000', 'C', '',
      '4', '00:00:03,000 --> 00:00:04,000', 'D', '',
      '5', '00:00:04,000 --> 00:00:05,000', 'E',
    ].join('\n');
    const sentences = parseTranscript(srt);
    const seekSequence = [0, 4.5, 1.0, 3.5, 0.5, 2.5, 4.9];
    const expected =     [1,   5,   2,   4,   1,   3,   5];
    for (let i = 0; i < seekSequence.length; i++) {
      const active = findActiveSentence(sentences, seekSequence[i]);
      if (!active || active.id !== expected[i])
        throw new Error(`Seek to ${seekSequence[i]}s: expected line ${expected[i]}, got ${active?.id ?? 'none'}`);
    }
    return true;
  });
}
