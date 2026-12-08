import * as fs from "fs";
import type { ReportEntry } from "../helpers.js";
import { parseTranscript } from "../../../src/lib/utils.js";
import {
  detectCumulativeDrift,
  findActiveSentence,
  findRelativeTimingAnomalies,
  maskPattern,
  realSrtPath,
  unitCheck,
} from "./helpers.js";

export function runDriftAndBoundaryChecks(report: ReportEntry[]) {
  // ── Relative timing anomaly detection ──────────────────────────────────────

  console.log('\n─── 15. Relative Timing Anomalies ───');

  unitCheck(report, '15u. Anomaly detection: finds outlier among neighbors', () => {
    const srt = [
      '1', '00:00:00,000 --> 00:00:02,000', 'This is a normal sentence here', '',
      '2', '00:00:02,000 --> 00:00:04,000', 'Another normal speed sentence too', '',
      '3', '00:00:04,000 --> 00:00:04,300', 'Way too many words crammed into this tiny window really fast now', '',
      '4', '00:00:04,300 --> 00:00:06,300', 'Back to a normal speaking rate again', '',
      '5', '00:00:06,300 --> 00:00:08,300', 'And another perfectly normal sentence',
    ].join('\n');
    const anomalies = findRelativeTimingAnomalies(parseTranscript(srt));
    if (anomalies.length === 0)
      throw new Error('Expected to detect the outlier sentence 3');
    if (!anomalies.some(a => a.lineId === 3))
      throw new Error(`Detected anomalies at lines ${anomalies.map(a => a.lineId).join(',')}, expected line 3`);
    return true;
  });

  unitCheck(report, '15v. Anomaly detection: consistent-rate SRT has no anomalies', () => {
    const srt = [
      '1', '00:00:00,000 --> 00:00:02,000', 'Five words in this sentence', '',
      '2', '00:00:02,000 --> 00:00:04,000', 'Also five words right here', '',
      '3', '00:00:04,000 --> 00:00:06,000', 'Still five words per line', '',
      '4', '00:00:06,000 --> 00:00:08,000', 'Keeping the same word count', '',
      '5', '00:00:08,000 --> 00:00:10,000', 'Final five words to check',
    ].join('\n');
    const anomalies = findRelativeTimingAnomalies(parseTranscript(srt));
    if (anomalies.length > 0)
      throw new Error(`Consistent-rate SRT should have no anomalies but found: ${anomalies.map(a => a.message).join('; ')}`);
    return true;
  });

  unitCheck(report, '15w. Anomaly detection: slow outlier among fast neighbors', () => {
    const srt = [
      '1', '00:00:00,000 --> 00:00:01,000', 'Quick words from the speaker', '',
      '2', '00:00:01,000 --> 00:00:02,000', 'Another fast sentence here ok', '',
      '3', '00:00:02,000 --> 00:00:10,000', 'A slow drawn out sentence here', '',
      '4', '00:00:10,000 --> 00:00:11,000', 'More quick words from the person', '',
      '5', '00:00:11,000 --> 00:00:12,000', 'Final fast sentence right here',
    ].join('\n');
    const anomalies = findRelativeTimingAnomalies(parseTranscript(srt));
    if (!anomalies.some(a => a.lineId === 3))
      throw new Error('Expected to detect slow outlier at line 3');
    return true;
  });

  if (fs.existsSync(realSrtPath)) {
    const srtContent = fs.readFileSync(realSrtPath, 'utf8');
    const sentences = parseTranscript(srtContent);

    unitCheck(report, '15x. Real SRT: relative anomalies count is low', () => {
      const anomalies = findRelativeTimingAnomalies(sentences);
      const threshold = Math.ceil(sentences.length * 0.06);
      if (anomalies.length > threshold)
        throw new Error(`${anomalies.length} anomalies (>${threshold} = 6% of ${sentences.length} lines):\n${anomalies.slice(0, 8).map(a => a.message).join('\n')}`);
      return true;
    });

    unitCheck(report, '15y. Real SRT lines 20-26: no unexpected relative anomalies', () => {
      const nearby = sentences.filter(s => s.id >= 20 && s.id <= 26);
      const anomalies = findRelativeTimingAnomalies(nearby);
      const knownWideAlignment = new Set<number>();
      const unexpected = anomalies.filter(a => !knownWideAlignment.has(a.lineId));
      if (unexpected.length > 0)
        throw new Error(`Unexpected anomalies in lines 20-26:\n${unexpected.map(a => a.message).join('\n')}`);
      return true;
    });
  }

  // ── Cumulative drift detection ─────────────────────────────────────────────

  console.log('\n─── 15. Cumulative Drift Detection ───');

  unitCheck(report, '15z. Drift detection: uniform SRT has no drift', () => {
    const lines: string[] = [];
    for (let i = 0; i < 20; i++) {
      lines.push(`${i + 1}`, `00:00:${String(i * 2).padStart(2, '0')},000 --> 00:00:${String(i * 2 + 1).padStart(2, '0')},800`, `Sentence number ${i + 1} is here`, '');
    }
    const result = detectCumulativeDrift(parseTranscript(lines.join('\n')));
    if (result.drifted)
      throw new Error(`Uniform SRT should not drift, ratio=${result.ratio.toFixed(2)}`);
    return true;
  });

  unitCheck(report, '15aa. Drift detection: catches accelerating SRT', () => {
    const fmt = (sec: number) => {
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      const whole = Math.floor(s);
      const ms = Math.round((s - whole) * 1000);
      return `00:${String(m).padStart(2, '0')}:${String(whole).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
    };
    const parts: string[] = [];
    let cursor = 0;
    for (let i = 0; i < 20; i++) {
      const duration = i < 10 ? 2.0 : 0.3;
      const start = cursor;
      const end = start + duration;
      parts.push(`${i + 1}`, `${fmt(start)} --> ${fmt(end)}`, `This is test sentence number ${i + 1}`, '');
      cursor = end;
    }
    const result = detectCumulativeDrift(parseTranscript(parts.join('\n')));
    if (!result.drifted)
      throw new Error(`Expected drift in accelerating SRT, ratio=${result.ratio.toFixed(2)}`);
    return true;
  });

  if (fs.existsSync(realSrtPath)) {
    const srtContent = fs.readFileSync(realSrtPath, 'utf8');
    const sentences = parseTranscript(srtContent);

    unitCheck(report, '15ab. Real SRT: no cumulative drift', () => {
      const result = detectCumulativeDrift(sentences);
      if (result.drifted)
        throw new Error(`Cumulative drift detected: early avg ${result.earlyAvgWps.toFixed(1)} wps vs late avg ${result.lateAvgWps.toFixed(1)} wps (ratio ${result.ratio.toFixed(2)})`);
      return true;
    });
  }

  // ── Dictation boundary simulation ──────────────────────────────────────────

  console.log('\n─── 15. Dictation Boundary Simulation ───');

  unitCheck(report, '15ac. Boundary: mask pattern matches word structure', () => {
    if (maskPattern('And along the way,') !== '*** ***** *** ***')
      throw new Error(`Expected "*** ***** *** ***", got "${maskPattern('And along the way,')}"`);
    if (maskPattern('Hello, world!') !== '***** *****')
      throw new Error(`Expected "***** *****", got "${maskPattern('Hello, world!')}"`);
    if (maskPattern("it's a test") !== '*** * ****')
      throw new Error(`Expected "*** * ****", got "${maskPattern("it's a test")}"`);
    return true;
  });

  unitCheck(report, '15ad. Boundary: mask preserves word count and lengths', () => {
    const mask = maskPattern('Hello, world! Test.');
    const words = mask.split(' ');
    if (words.length !== 3)
      throw new Error(`Expected 3 masked words, got ${words.length}: "${mask}"`);
    if (words[0].length !== 5)
      throw new Error(`"Hello" should mask to 5 stars, got ${words[0].length}`);
    if (words[1].length !== 5)
      throw new Error(`"world" should mask to 5 stars, got ${words[1].length}`);
    if (words[2].length !== 4)
      throw new Error(`"Test" should mask to 4 stars, got ${words[2].length}`);
    return true;
  });

  unitCheck(report, '15ae. Boundary: seek to start shows correct sentence', () => {
    const srt = [
      '1', '00:00:00,000 --> 00:00:02,000', 'First sentence here.', '',
      '2', '00:00:02,000 --> 00:00:04,000', 'Second sentence here.', '',
      '3', '00:00:04,000 --> 00:00:06,000', 'Third sentence here.',
    ].join('\n');
    const sentences = parseTranscript(srt);
    for (const s of sentences) {
      const active = findActiveSentence(sentences, s.start);
      if (!active || active.id !== s.id)
        throw new Error(`At start of line ${s.id} (t=${s.start}), got line ${active?.id ?? 'none'}`);
    }
    return true;
  });

  unitCheck(report, '15af. Boundary: seek just before end stays on same sentence', () => {
    const srt = [
      '1', '00:00:00,000 --> 00:00:02,000', 'First.', '',
      '2', '00:00:02,000 --> 00:00:04,000', 'Second.',
    ].join('\n');
    const sentences = parseTranscript(srt);
    const justBeforeEnd = sentences[0].end - 0.01;
    const active = findActiveSentence(sentences, justBeforeEnd);
    if (!active || active.id !== 1)
      throw new Error(`At t=${justBeforeEnd} (just before line 1 end), expected line 1, got ${active?.id ?? 'none'}`);
    return true;
  });

  unitCheck(report, '15ag. Boundary: seek to exact end transitions to next', () => {
    const srt = [
      '1', '00:00:00,000 --> 00:00:02,000', 'First.', '',
      '2', '00:00:02,000 --> 00:00:04,000', 'Second.',
    ].join('\n');
    const sentences = parseTranscript(srt);
    const active = findActiveSentence(sentences, sentences[0].end);
    if (!active || active.id !== 2)
      throw new Error(`At exact end of line 1 (t=${sentences[0].end}), expected line 2, got ${active?.id ?? 'none'}`);
    return true;
  });

  if (fs.existsSync(realSrtPath)) {
    const srtContent = fs.readFileSync(realSrtPath, 'utf8');
    const sentences = parseTranscript(srtContent);

    unitCheck(report, '15ah. Real SRT: every sentence start maps to itself', () => {
      const knownZeroDuration = new Set([613]); // zero-duration can't match start >= start && start < end
      const mismatches: string[] = [];
      for (const s of sentences) {
        if (knownZeroDuration.has(s.id)) continue;
        const active = findActiveSentence(sentences, s.start);
        if (!active || active.id !== s.id) {
          mismatches.push(`Line ${s.id} at t=${s.start.toFixed(3)}s → got line ${active?.id ?? 'none'}`);
        }
      }
      if (mismatches.length > 0)
        throw new Error(`${mismatches.length} mismatches:\n${mismatches.slice(0, 5).join('\n')}`);
      return true;
    });

    unitCheck(report, '15ai. Real SRT: start times are monotonically increasing', () => {
      const violations: string[] = [];
      for (let i = 1; i < sentences.length; i++) {
        if (sentences[i].start < sentences[i - 1].start) {
          violations.push(
            `Line ${sentences[i].id} starts at ${sentences[i].start.toFixed(3)}s before line ${sentences[i - 1].id} at ${sentences[i - 1].start.toFixed(3)}s`
          );
        }
      }
      if (violations.length > 0)
        throw new Error(`${violations.length} out-of-order sentences:\n${violations.slice(0, 5).join('\n')}`);
      return true;
    });

    unitCheck(report, '15aj. Real SRT: no unexpected micro-duration multi-word sentences (< 0.3s)', () => {
      const knownQuickExclamations = new Set([260, 613]);
      const micro = sentences.filter(s => {
        const words = s.text.split(/\s+/).filter(w => w).length;
        return (s.end - s.start) < 0.3 && words > 1 && !knownQuickExclamations.has(s.id);
      });
      if (micro.length > 0)
        throw new Error(`${micro.length} micro-duration multi-word sentences:\n${micro.slice(0, 5).map(s => `Line ${s.id}: ${(s.end - s.start).toFixed(3)}s "${s.text.slice(0, 40)}"`).join('\n')}`);
      return true;
    });

    unitCheck(report, '15ak. Real SRT: mask pattern at line 22 matches expected', () => {
      const line22 = sentences.find(s => s.id === 22);
      if (!line22) throw new Error('Line 22 not found');
      const mask = maskPattern(line22.text);
      const expectedMask = '****** *** ********* ** ** **** *** ******* ** *** *************** ********** ******** ***';
      if (mask !== expectedMask)
        throw new Error(`Line 22 mask "${mask}" does not match expected pattern "${expectedMask}"`);
      return true;
    });

    unitCheck(report, '15al. Real SRT: line 22 and 23 have distinct masks', () => {
      const line22 = sentences.find(s => s.id === 22);
      const line23 = sentences.find(s => s.id === 23);
      if (!line22 || !line23) throw new Error('Missing lines 22/23');
      const mask22 = maskPattern(line22.text);
      const mask23 = maskPattern(line23.text);
      if (mask22 === mask23)
        throw new Error(`Lines 22 and 23 have identical mask "${mask22}" - user cannot tell them apart in dictation mode`);
      return true;
    });

    unitCheck(report, '15am. Real SRT: boundary sweep at 0.1s intervals around line 22', () => {
      const line22 = sentences.find(s => s.id === 22)!;
      const errors: string[] = [];
      for (let t = line22.start; t < line22.end; t += 0.1) {
        const active = findActiveSentence(sentences, t);
        if (!active || active.id !== 22)
          errors.push(`t=${t.toFixed(2)}s → line ${active?.id ?? 'none'} (expected 22)`);
      }
      if (errors.length > 0)
        throw new Error(`${errors.length} boundary mismatches:\n${errors.join('\n')}`);
      return true;
    });
  }

}
