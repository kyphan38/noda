import * as fs from "fs";
import * as path from "path";
import type { ReportEntry } from "../helpers.js";
import { parseTranscript } from "../../../src/lib/utils.js";
import type { Sentence } from "../../../src/types/index.js";
import {
  findActiveSentence,
  findTimingIssues,
  realSrtPath,
  unitCheck,
} from "./helpers.js";

export function runTimingChecks(report: ReportEntry[]) {
  console.log('\n─── 15. SRT Timing Validation ───');

  // ── parseTranscript correctness ──────────────────────────────────────────────

  unitCheck(report, '15a. parseTranscript: correct timestamp conversion', () => {
    const srt = [
      '1', '00:00:06,840 --> 00:00:11,750', 'Hello world.', '',
      '2', '00:01:18,700 --> 00:01:19,760', 'And along the way,',
    ].join('\n');
    const result = parseTranscript(srt);
    if (result.length !== 2) throw new Error(`Expected 2 sentences, got ${result.length}`);
    if (Math.abs(result[0].start - 6.84) > 0.001)
      throw new Error(`Line 1 start: expected 6.84, got ${result[0].start}`);
    if (Math.abs(result[0].end - 11.75) > 0.001)
      throw new Error(`Line 1 end: expected 11.75, got ${result[0].end}`);
    if (Math.abs(result[1].start - 78.7) > 0.001)
      throw new Error(`Line 2 start: expected 78.7, got ${result[1].start}`);
    if (Math.abs(result[1].end - 79.76) > 0.001)
      throw new Error(`Line 2 end: expected 79.76, got ${result[1].end}`);
    return true;
  });

  unitCheck(report, '15b. parseTranscript: preserves text content', () => {
    const srt = [
      '1', '00:00:00,000 --> 00:00:01,000', 'Hello, world!', '',
      '2', '00:00:01,000 --> 00:00:02,000', 'Line two.',
    ].join('\n');
    const result = parseTranscript(srt);
    if (result[0].text !== 'Hello, world!')
      throw new Error(`Expected "Hello, world!", got "${result[0].text}"`);
    if (result[1].text !== 'Line two.')
      throw new Error(`Expected "Line two.", got "${result[1].text}"`);
    return true;
  });

  unitCheck(report, '15c. parseTranscript: handles empty input', () => {
    if (parseTranscript('').length !== 0) throw new Error('Non-empty result for empty input');
    return true;
  });

  unitCheck(report, '15d. parseTranscript: handles multi-line subtitle text', () => {
    const srt = [
      '1', '00:00:00,000 --> 00:00:02,000', 'Line one', 'continues here.',
    ].join('\n');
    const result = parseTranscript(srt);
    if (result[0].text !== 'Line one\ncontinues here.')
      throw new Error(`Expected multi-line text, got "${result[0].text}"`);
    return true;
  });

  unitCheck(report, '15d2. parseTranscript: skips malformed/truncated blocks', () => {
    // Missing timestamp line
    const srt1 = ['1', 'No timestamp here', 'Hello.', '', '2', '00:00:01,000 --> 00:00:02,000', 'Valid.'].join('\n');
    const r1 = parseTranscript(srt1);
    if (r1.length !== 1 || r1[0].text !== 'Valid.')
      throw new Error(`Expected 1 valid sentence, got ${r1.length}: ${r1.map(s => s.text).join(', ')}`);

    // Block with only a number (truncated)
    const srt2 = ['1', '00:00:00,000 --> 00:00:01,000', 'Good.', '', '2'].join('\n');
    const r2 = parseTranscript(srt2);
    if (r2.length !== 1)
      throw new Error(`Truncated block: expected 1 sentence, got ${r2.length}`);

    // Empty text lines
    const srt3 = ['1', '00:00:00,000 --> 00:00:01,000', '', '', '2', '00:00:01,000 --> 00:00:02,000', 'OK.'].join('\n');
    const r3 = parseTranscript(srt3);
    const withText = r3.filter(s => s.text.trim().length > 0);
    if (withText.length < 1)
      throw new Error(`Expected at least 1 sentence with text, got ${withText.length}`);
    return true;
  });

  unitCheck(report, '15e. parseTranscript: handles Windows line endings', () => {
    const srt = '1\r\n00:00:00,000 --> 00:00:01,000\r\nHello.\r\n\r\n2\r\n00:00:01,000 --> 00:00:02,000\r\nWorld.';
    const result = parseTranscript(srt);
    if (result.length !== 2) throw new Error(`Expected 2 sentences, got ${result.length}`);
    return true;
  });

  // ── Sentence matching determinism ──────────────────────────────────────────

  // parseTranscript clamps an earlier cue's end to the next cue's start.
  unitCheck(report, '15f. Matching: overlapping SRT is clamped so only the later sentence is active', () => {
    const srt = [
      '1', '00:00:00,000 --> 00:00:02,000', 'A', '',
      '2', '00:00:01,000 --> 00:00:03,000', 'B',
    ].join('\n');
    const sentences = parseTranscript(srt);
    const atOverlap = sentences.filter(s => 1.5 >= s.start && 1.5 < s.end);
    if (atOverlap.length !== 1)
      throw new Error(`Expected 1 active at t=1.5 after clamping, got ${atOverlap.length}`);
    const active = findActiveSentence(sentences, 1.5);
    if (!active || active.id !== 2)
      throw new Error(`findActiveSentence should return the later line (2), got ${active?.id ?? 'none'}`);
    return true;
  });

  unitCheck(report, '15f2. Matching: non-overlapping SRT has at most one active', () => {
    const srt = [
      '1', '00:00:00,000 --> 00:00:01,000', 'A', '',
      '2', '00:00:01,000 --> 00:00:02,000', 'B', '',
      '3', '00:00:02,500 --> 00:00:03,500', 'C',
    ].join('\n');
    const sentences = parseTranscript(srt);
    const testTimes = [0, 0.5, 0.999, 1.0, 1.5, 1.999, 2.0, 2.25, 2.5, 3.0, 3.499, 3.5, 4.0];
    for (const t of testTimes) {
      const active = sentences.filter(s => t >= s.start && t < s.end);
      if (active.length > 1)
        throw new Error(`${active.length} active at t=${t}: ${active.map(s => s.id).join(',')}`);
    }
    return true;
  });

  unitCheck(report, '15g. Matching: exclusive upper bound (end time activates next)', () => {
    const srt = [
      '1', '00:00:00,000 --> 00:00:01,000', 'A', '',
      '2', '00:00:01,000 --> 00:00:02,000', 'B',
    ].join('\n');
    const sentences = parseTranscript(srt);
    const atBoundary = findActiveSentence(sentences, 1.0);
    if (!atBoundary || atBoundary.id !== 2)
      throw new Error(`At t=1.0, expected line 2, got ${atBoundary?.id ?? 'none'}`);
    return true;
  });

  unitCheck(report, '15h. Matching: gap between sentences returns no active', () => {
    const srt = [
      '1', '00:00:00,000 --> 00:00:01,000', 'A', '',
      '2', '00:00:02,000 --> 00:00:03,000', 'B',
    ].join('\n');
    const sentences = parseTranscript(srt);
    const inGap = findActiveSentence(sentences, 1.5);
    if (inGap) throw new Error(`Expected no active at t=1.5, got line ${inGap.id}`);
    return true;
  });

  // ── Timing quality detection ───────────────────────────────────────────────

  unitCheck(report, '15i. Detection: finds overlapping timestamps', () => {
    // Raw cues: parseTranscript would already have clamped this overlap away.
    const raw: Sentence[] = [
      { id: 1, start: 0, end: 1.5, text: 'A' },
      { id: 2, start: 1, end: 2.5, text: 'B' },
    ];
    const issues = findTimingIssues(raw);
    const overlaps = issues.filter(i => i.type === 'overlap');
    if (overlaps.length !== 1)
      throw new Error(`Expected 1 overlap, found ${overlaps.length}`);
    return true;
  });

  unitCheck(report, '15j. Detection: finds negative durations', () => {
    const srt = [
      '1', '00:00:02,000 --> 00:00:01,000', 'Backwards',
    ].join('\n');
    const issues = findTimingIssues(parseTranscript(srt));
    const negatives = issues.filter(i => i.type === 'negative-duration');
    if (negatives.length !== 1)
      throw new Error(`Expected 1 negative duration, found ${negatives.length}`);
    return true;
  });

  unitCheck(report, '15k. Detection: flags impossible speaking rate', () => {
    const srt = [
      '1', '00:00:00,000 --> 00:00:00,500',
      'This is way too many words to say in half a second obviously',
    ].join('\n');
    const issues = findTimingIssues(parseTranscript(srt));
    const rateIssues = issues.filter(i => i.type === 'speaking-rate-high');
    if (rateIssues.length !== 1)
      throw new Error(`Expected 1 high-rate issue, found ${rateIssues.length}`);
    return true;
  });

  unitCheck(report, '15k2. Detection: flags low speaking rate (< 0.8 wps)', () => {
    const srt = [
      '1', '00:00:00,000 --> 00:00:05,500',
      'Only three words here',
    ].join('\n');
    const issues = findTimingIssues(parseTranscript(srt));
    const rateIssues = issues.filter(i => i.type === 'speaking-rate-low');
    if (rateIssues.length !== 1)
      throw new Error(`Expected 1 low-rate issue for 4 words in 5.5s (0.73 wps), found ${rateIssues.length}`);
    return true;
  });

  unitCheck(report, '15k3. Detection: normal speaking rate (>= 0.8 wps) not flagged', () => {
    const srt = [
      '1', '00:00:00,000 --> 00:00:04,000',
      'These four words pass easily',
    ].join('\n');
    const issues = findTimingIssues(parseTranscript(srt));
    const rateIssues = issues.filter(i => i.type === 'speaking-rate-low');
    if (rateIssues.length !== 0)
      throw new Error(`5 words in 4s (1.25 wps) should not be flagged, found ${rateIssues.length} issues`);
    return true;
  });

  unitCheck(report, '15l. Detection: clean SRT has no issues', () => {
    const srtPath = path.join(process.cwd(), 'scripts', 'fixtures', 'test-lesson.srt');
    const srt = fs.readFileSync(srtPath, 'utf8');
    const issues = findTimingIssues(parseTranscript(srt));
    if (issues.length > 0)
      throw new Error(`Test fixture should be clean but found ${issues.length} issues:\n${issues.map(i => i.message).join('\n')}`);
    return true;
  });

  // ── Real SRT validation (Switzerland video) ──────────────────────────────────

  if (fs.existsSync(realSrtPath)) {
    const srtContent = fs.readFileSync(realSrtPath, 'utf8');
    const sentences = parseTranscript(srtContent);

    unitCheck(report, '15m. Real SRT: parses all 859 sentences', () => {
      if (sentences.length !== 859)
        throw new Error(`Expected 859 sentences, got ${sentences.length}`);
      return true;
    });

    unitCheck(report, '15n. Real SRT: no negative durations', () => {
      const knownZeroDuration = new Set([613]); // "Come on!" - stable-ts artifact
      const bad = sentences.filter(s => s.end < s.start || (s.end === s.start && !knownZeroDuration.has(s.id)));
      if (bad.length > 0)
        throw new Error(`${bad.length} sentences with zero/negative duration: ${bad.map(s => `Line ${s.id}`).join(', ')}`);
      return true;
    });

    unitCheck(report, '15o. Real SRT: no overlapping timestamps', () => {
      const issues = findTimingIssues(sentences).filter(i => i.type === 'overlap');
      if (issues.length > 0)
        throw new Error(`${issues.length} overlaps found:\n${issues.slice(0, 5).map(i => i.message).join('\n')}`);
      return true;
    });

    unitCheck(report, '15p. Real SRT: speaking rate within bounds (allowing stable-ts alignment artifacts)', () => {
      const knownAlignmentArtifacts = new Set([42, 63, 260, 416, 482, 506, 510, 520, 533, 638, 699, 712, 733, 794, 810]);
      const issues = findTimingIssues(sentences).filter(
        i => (i.type === 'speaking-rate-high' || i.type === 'speaking-rate-low')
          && !knownAlignmentArtifacts.has(i.lineId)
      );
      if (issues.length > 0)
        throw new Error(`${issues.length} unexpected rate issues:\n${issues.slice(0, 10).map(i => i.message).join('\n')}`);
      return true;
    });

    unitCheck(report, '15q. Real SRT line 22: timestamp and text match expected', () => {
      const line22 = sentences.find(s => s.id === 22);
      if (!line22) throw new Error('Line 22 not found in parsed output');
      if (Math.abs(line22.start - 79.94) > 0.01)
        throw new Error(`Line 22 start: expected 79.94s, got ${line22.start}s`);
      if (Math.abs(line22.end - 84.64) > 0.01)
        throw new Error(`Line 22 end: expected 84.64s, got ${line22.end}s`);
      const expected22 = 'locals who responded to my call for stories on our community-driven journalism platform are';
      if (line22.text !== expected22)
        throw new Error(`Line 22 text: expected "${expected22}", got "${line22.text}"`);
      return true;
    });

    unitCheck(report, '15r. Real SRT: at t=79.0s sentence matching returns line 21', () => {
      const active = findActiveSentence(sentences, 79.0);
      if (!active)
        throw new Error('No active sentence at t=79.0s');
      if (active.id !== 21)
        throw new Error(`At t=79.0s, expected line 21, got line ${active.id} ("${active.text}")`);
      return true;
    });

    unitCheck(report, '15s. Real SRT line 22: speaking rate within normal range', () => {
      const line22 = sentences.find(s => s.id === 22);
      if (!line22) throw new Error('Line 22 not found');
      const duration = line22.end - line22.start;
      const words = line22.text.split(/\s+/).filter(w => w).length;
      const wps = words / duration;
      if (wps < 0.8)
        throw new Error(`Line 22 ("${line22.text}"): ${wps.toFixed(2)} wps - below 0.8 threshold`);
      const issues = findTimingIssues([line22]);
      const rateIssues = issues.filter(i => i.type === 'speaking-rate-low');
      if (rateIssues.length > 0)
        throw new Error(`Line 22 unexpectedly flagged: ${rateIssues[0].message}`);
      return true;
    });

    unitCheck(report, '15s2. Detection: low-rate check skips 2-word sentences (words > 2 guard)', () => {
      // findTimingIssues only flags speaking-rate-low when words > 2.
      // A 2-word sentence in a long duration (e.g. "Thank you" in 10s) is
      // plausible (pause, transition) and should NOT be flagged.
      const srt = [
        '1', '00:00:00,000 --> 00:00:10,000', 'Thank you',
      ].join('\n');
      const issues = findTimingIssues(parseTranscript(srt));
      const lowRate = issues.filter(i => i.type === 'speaking-rate-low');
      if (lowRate.length > 0)
        throw new Error(`2-word sentence should be exempt from low-rate check, but got: ${lowRate[0].message}`);

      // A 3-word sentence in a longer duration SHOULD be flagged (0.27 wps < 0.8)
      const srt2 = [
        '1', '00:00:00,000 --> 00:00:11,000', 'Thank you kindly',
      ].join('\n');
      const issues2 = findTimingIssues(parseTranscript(srt2));
      const lowRate2 = issues2.filter(i => i.type === 'speaking-rate-low');
      if (lowRate2.length !== 1)
        throw new Error(`3-word sentence at 0.27 wps should be flagged, got ${lowRate2.length} issues`);
      return true;
    });

    unitCheck(report, '15t. Real SRT lines 21-24: continuous timeline (no large gaps)', () => {
      const line21 = sentences.find(s => s.id === 21)!;
      const line22 = sentences.find(s => s.id === 22)!;
      const line23 = sentences.find(s => s.id === 23)!;
      const line24 = sentences.find(s => s.id === 24)!;
      if (!line21 || !line22 || !line23 || !line24) throw new Error('Missing lines 21-24');
      const gap21to22 = line22.start - line21.end;
      const gap22to23 = line23.start - line22.end;
      const gap23to24 = line24.start - line23.end;
      if (gap21to22 > 9.0)
        throw new Error(`Gap between line 21 and 22: ${gap21to22.toFixed(3)}s - may indicate missing content`);
      if (gap22to23 > 0.5)
        throw new Error(`Gap between line 22 and 23: ${gap22to23.toFixed(3)}s - may indicate missing content`);
      if (gap23to24 > 1.5)
        throw new Error(`Gap between line 23 and 24: ${gap23to24.toFixed(3)}s - may indicate missing content`);
      return true;
    });
  } else {
    console.log('  ⊘ Real SRT file not found - skipping real-file tests');
  }

}
