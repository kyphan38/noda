'use client';

import React, { useMemo } from 'react';
import { Check, Minus, Volume2, X } from 'lucide-react';

import { ScoreChart } from '@/components/ScoreChart';
import { fixNext } from '@/lib/speaking-feedback';
import { paceNote } from '@/lib/speaking-score';
import { attemptScores } from '@/lib/speaking-stats';
import type { SpeakingSegment } from '@/lib/speakingSegments';
import type { SpeakingAttempt, SpeakingBand } from '@/types';

const BAND_LABEL: Record<SpeakingBand, string> = {
  great: 'Great',
  good: 'Good',
  practice: 'Keep practicing',
};

interface SpeakingResultProps {
  segment: SpeakingSegment;
  attempt: SpeakingAttempt;
  /** Every try of this part, oldest first. */
  tries: SpeakingAttempt[];
  /** Plays the original: one sentence of the part, or all of it. */
  onHear: (sentence: number | null) => void;
}

/** The score, what to work on next, and everything else one tap away. */
export function SpeakingResult({ segment, attempt, tries, onHear }: SpeakingResultProps) {
  const fixes = useMemo(() => fixNext(attempt, segment.sentences.map((s) => s.text)), [attempt, segment]);
  const best = Math.max(...tries.map((t) => t.score));
  const done = attempt.checks.filter((c) => c.result === 'yes').length;
  const pace = paceNote(attempt);

  return (
    <div className="grid gap-3 border-t border-gray-800 pt-3" data-speaking-result>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-gray-300">
        <span className="text-3xl font-semibold tabular-nums text-white">{attempt.score}</span>
        <span>{BAND_LABEL[attempt.band]}</span>
        {attempt.checks.length > 0 && (
          <span className="tabular-nums text-gray-400">
            {done}/{attempt.checks.length} sounds
          </span>
        )}
        {pace && <span className="text-gray-400">{pace}</span>}
        {tries.length > 1 && (
          <span className="text-xs tabular-nums text-gray-500">
            Best {best} · {tries.length} tries
          </span>
        )}
      </div>

      {fixes.length > 0 && (
        <Section title="Fix next">
          {fixes.map((f, i) => (
            <li key={i}>
              <button
                type="button"
                onClick={() => onHear(f.sentence)}
                title="Hear the original"
                data-speaking-fix
                className="-mx-1.5 flex w-[calc(100%+0.75rem)] items-start gap-2 rounded-md px-1.5 py-1 text-left text-sm text-gray-300 hover:bg-gray-800/60"
              >
                <Volume2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gray-500" aria-hidden />
                <span>
                  {f.text && <span className="font-medium text-gray-100">{f.text}</span>}
                  {f.heard && ` → "${f.heard}"`}
                  {f.text && f.why && ': '}
                  {f.why}
                </span>
              </button>
            </li>
          ))}
        </Section>
      )}

      <Details attempt={attempt} tries={tries} />
    </div>
  );
}

function Details({ attempt, tries }: { attempt: SpeakingAttempt; tries: SpeakingAttempt[] }) {
  const words = attempt.referenceText.split(/\s+/).filter(Boolean);
  return (
    // Keyed by attempt: a new result starts closed again.
    <details key={attempt.id} data-speaking-details>
      <summary className="w-fit cursor-pointer text-sm text-gray-400 hover:text-gray-100">Details</summary>
      <div className="grid gap-3 pt-3">
        {attempt.wordIssues.length > 0 && (
          <Section title="Words">
            {attempt.wordIssues.map((i) => (
              <li key={i.index} className="text-sm text-gray-300">
                <span className="font-medium text-gray-100">{words[i.index] ?? ''}</span>
                {i.kind === 'missing' ? ' - missing' : ` → "${i.heard}"`}
                {i.kind === 'mispronounced' && i.tip && <span className="text-gray-400">: {i.tip}</span>}
              </li>
            ))}
          </Section>
        )}

        <Section title="Sounds">
          {attempt.checks.length === 0 && (
            <li className="text-sm text-gray-400">Not checked. Open Sounds on these lines first, then try again.</li>
          )}
          {attempt.checks.map((c) => (
            <li key={c.id} className="flex items-start gap-2 text-sm text-gray-300">
              <span className="mt-0.5 shrink-0 text-gray-400" role="img" aria-label={c.result}>
                {c.result === 'yes' ? (
                  <Check className="h-3.5 w-3.5 text-gray-100" />
                ) : c.result === 'partly' ? (
                  <Minus className="h-3.5 w-3.5" />
                ) : (
                  <X className="h-3.5 w-3.5" />
                )}
              </span>
              <span>
                <span className="text-gray-100">{c.text}</span>
                {c.sounds && <span className="text-gray-400"> → {c.sounds}</span>}
                {c.why && c.result !== 'yes' && <span className="block text-gray-400">{c.why}</span>}
              </span>
            </li>
          ))}
        </Section>

        {attempt.delivery && attempt.delivery.length > 0 && (
          <Section title="Stress & tone">
            {attempt.delivery.map((d) => (
              <li key={d.aspect} className="text-sm text-gray-300">
                <span className="text-gray-500">{d.aspect === 'stress' ? 'Stress' : 'Tone'} · </span>
                {d.text && <span className="font-medium text-gray-100">{d.text}: </span>}
                {d.why}
              </li>
            ))}
          </Section>
        )}

        <Section title="Pace">
          <li className="text-sm tabular-nums text-gray-300">
            You {Math.round(attempt.learnerSeconds)}s · Speaker {Math.round(attempt.referenceSeconds)}s
          </li>
        </Section>

        {tries.length > 1 && <ScoreChart points={attemptScores(tries)} label="latest" />}
      </div>
    </details>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h4 className="mb-1 text-xs font-medium uppercase tracking-wide text-gray-500">{title}</h4>
      <ul className="grid gap-1">{children}</ul>
    </div>
  );
}
