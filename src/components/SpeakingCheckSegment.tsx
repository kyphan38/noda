'use client';

import React, { useMemo, useRef, useState } from 'react';
import { Check, ChevronRight, Mic, Minus, Play, Square, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { SpeakingSegment } from '@/lib/speakingSegments';
import { cn } from '@/lib/utils';
import type { SpeakingAttempt, SpeakingBand } from '@/types';

const BAND_LABEL: Record<SpeakingBand, string> = {
  great: 'Great',
  good: 'Good',
  practice: 'Keep practicing',
};

const pct = (v: number) => `${Math.round(v * 100)}%`;
const formatClock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export interface SegmentBodyProps {
  segment: SpeakingSegment;
  attempt: SpeakingAttempt | undefined;
  tries: SpeakingAttempt[];
  recorderStatus: 'idle' | 'starting' | 'recording';
  elapsedMs: number;
  /** The time limit stopped the mic; the take waits for Stop (check) or Cancel. */
  timeUp: boolean;
  checking: boolean;
  error: string | null;
  takeUrl: string | null;
  onRecord: () => void;
  /** Drops the take being recorded; nothing is sent. */
  onCancel: () => void;
  /** Sends the last take again after a failed check. */
  onResend?: () => void;
  onNext?: () => void;
}

export function SegmentBody({
  segment,
  attempt,
  tries,
  recorderStatus,
  elapsedMs,
  timeUp,
  checking,
  error,
  takeUrl,
  onRecord,
  onCancel,
  onResend,
  onNext,
}: SegmentBodyProps) {
  const recording = recorderStatus === 'recording';
  // A result belongs to the text it was made for; after a transcript edit it no longer lines up.
  const result = attempt && attempt.referenceText === segment.text ? attempt : undefined;
  const best = tries.length ? Math.max(...tries.map((t) => t.score)) : null;

  return (
    <div className="grid gap-3 px-3 pb-3">
      <HighlightedText text={segment.text} attempt={result} />

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant={recording ? 'default' : 'secondary'}
          onClick={onRecord}
          disabled={checking || recorderStatus === 'starting'}
          data-speaking-record
        >
          {recording ? <Square className="fill-current" /> : <Mic />}
          {recording ? (timeUp ? 'Time is up. Check it' : `Stop ${formatClock(elapsedMs)}`) : result ? 'Try again' : 'Record'}
        </Button>
        {recording && <span className="h-2 w-2 animate-pulse rounded-full bg-gray-100" aria-label="Recording" />}
        {recording && (
          <Button type="button" variant="ghost" onClick={onCancel} data-speaking-cancel>
            <X />
            Cancel
          </Button>
        )}
        {checking && <span className="text-sm text-gray-400" role="status">Checking…</span>}
        {takeUrl && !recording && !checking && <PlayTake url={takeUrl} />}
        {onNext && result && !recording && !checking && (
          <Button type="button" variant="ghost" onClick={onNext} className="ml-auto">
            Next <ChevronRight />
          </Button>
        )}
      </div>

      {error && (
        <p className="text-sm text-gray-300" role="alert">
          {error}
          {onResend && !checking && (
            <button type="button" onClick={onResend} className="ml-3 text-gray-100 hover:text-white">
              Send again
            </button>
          )}
        </p>
      )}

      {result && !checking && <Result attempt={result} tries={tries.length} best={best} />}
    </div>
  );
}

function PlayTake({ url }: { url: string }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  return (
    <>
      <audio
        ref={audioRef}
        src={url}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        className="hidden"
      />
      <Button
        type="button"
        variant="ghost"
        onClick={() => {
          const el = audioRef.current;
          if (!el) return;
          if (el.paused) {
            el.currentTime = 0;
            void el.play();
          } else el.pause();
        }}
      >
        {playing ? <Square className="fill-current" /> : <Play />}
        My take
      </Button>
    </>
  );
}

function HighlightedText({ text, attempt }: { text: string; attempt?: SpeakingAttempt }) {
  const issues = useMemo(() => new Map((attempt?.wordIssues ?? []).map((i) => [i.index, i])), [attempt]);
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <p className="text-[15px] leading-relaxed text-gray-100">
      {words.map((w, i) => {
        const issue = issues.get(i);
        return (
          <React.Fragment key={i}>
            {i > 0 && ' '}
            {issue ? (
              <span
                data-word-issue={issue.kind}
                title={issue.kind === 'missing' ? 'Missing' : `Heard "${issue.heard}"`}
                className={cn(
                  issue.kind === 'missing'
                    ? 'text-gray-500 line-through'
                    : 'rounded-[3px] bg-gray-800 px-1 text-gray-100'
                )}
              >
                {w}
              </span>
            ) : (
              w
            )}
          </React.Fragment>
        );
      })}
    </p>
  );
}

function Result({ attempt, tries, best }: { attempt: SpeakingAttempt; tries: number; best: number | null }) {
  const words = attempt.referenceText.split(/\s+/).filter(Boolean);
  const parts: Array<[string, number | null]> = [
    ['Words', attempt.parts.words],
    ['Sounds', attempt.parts.sounds],
    ['Stress & tone', attempt.parts.delivery],
    ['Pace', attempt.parts.pace],
  ];
  return (
    <div className="grid gap-3 border-t border-gray-800 pt-3" data-speaking-result>
      <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
        <div>
          <span className="text-3xl font-semibold tabular-nums text-white">{attempt.score}</span>
          <span className="ml-2 text-sm text-gray-300">{BAND_LABEL[attempt.band]}</span>
        </div>
        {tries > 1 && best !== null && (
          <span className="pb-1 text-xs text-gray-500">
            Best {best} · {tries} tries
          </span>
        )}
      </div>

      {attempt.fixes.length > 0 && (
        <Section title="Fix next">
          {attempt.fixes.map((f, i) => (
            <li key={i} className="text-sm text-gray-300">
              {f.text && <span className="font-medium text-gray-100">{f.text}: </span>}
              {f.why}
            </li>
          ))}
        </Section>
      )}

      <dl className={cn('grid grid-cols-2 gap-2 sm:grid-cols-4', attempt.fixes.length > 0 && 'border-t border-gray-800 pt-3')}>
        {parts
          .filter(([, v]) => v !== null)
          .map(([label, v]) => (
            <div key={label} className="rounded-md bg-gray-800/60 px-2 py-1.5">
              <dt className="text-[11px] text-gray-400">{label}</dt>
              <dd className="font-mono text-sm text-gray-100">{pct(v as number)}</dd>
            </div>
          ))}
      </dl>

      {attempt.wordIssues.length > 0 && (
        <Section title="Words">
          {attempt.wordIssues.map((i) => (
            <li key={i.index} className="text-sm text-gray-300">
              <span className="font-medium text-gray-100">{words[i.index] ?? ''}</span>
              {i.kind === 'missing' ? ' - missing' : ` → "${i.heard}"`}
              {i.tip && <span className="text-gray-400">: {i.tip}</span>}
            </li>
          ))}
        </Section>
      )}

      {attempt.checks.length > 0 && (
        <Section title="Sounds">
          {attempt.checks.map((c) => (
            <li key={c.id} className="flex items-start gap-2 text-sm text-gray-300">
              <span className="mt-0.5 shrink-0 text-gray-400" aria-label={c.result}>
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
              </span>
            </li>
          ))}
        </Section>
      )}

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
    </div>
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
