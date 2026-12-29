'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Mic, Play, Square, Volume2, X } from 'lucide-react';

import { SpeakingResult } from '@/components/SpeakingResult';
import { Button } from '@/components/ui/button';
import type { SpeakingSegment } from '@/lib/speakingSegments';
import { cn } from '@/lib/utils';
import type { SpeakingAttempt } from '@/types';

const formatClock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export interface SegmentBodyProps {
  segment: SpeakingSegment;
  /** Every try of this text, oldest first; the last one is shown. */
  tries: SpeakingAttempt[];
  recorderStatus: 'idle' | 'starting' | 'recording';
  elapsedMs: number;
  /** The time limit stopped the mic; the take waits for Stop (check) or Cancel. */
  timeUp: boolean;
  checking: boolean;
  error: string | null;
  takeUrl: string | null;
  /** The original is playing. */
  hearing: boolean;
  /** Plays the original: one sentence of the part, or all of it. */
  onHear: (sentence: number | null) => void;
  onStopHearing: () => void;
  onRecord: () => void;
  /** Drops the take being recorded; nothing is sent. */
  onCancel: () => void;
  /** Sends the last take again after a failed check. */
  onResend?: () => void;
  onNext?: () => void;
}

export function SegmentBody({
  segment,
  tries,
  recorderStatus,
  elapsedMs,
  timeUp,
  checking,
  error,
  takeUrl,
  hearing,
  onHear,
  onStopHearing,
  onRecord,
  onCancel,
  onResend,
  onNext,
}: SegmentBodyProps) {
  const recording = recorderStatus === 'recording';
  const result = tries.at(-1);
  // The mic would hear the original too.
  const micOff = recorderStatus === 'idle';

  return (
    <div className="grid gap-3 px-3 pb-3">
      <HighlightedText segment={segment} attempt={result} onHear={micOff ? onHear : undefined} />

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
        {micOff && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => (hearing ? onStopHearing() : onHear(null))}
            aria-label={hearing ? 'Stop the original' : 'Hear the original'}
            title={hearing ? 'Stop' : 'Hear the original'}
            data-speaking-hear
          >
            {hearing ? <Square className="fill-current" /> : <Volume2 />}
          </Button>
        )}
        {recording && !timeUp && <span className="h-2 w-2 animate-pulse rounded-full bg-gray-100" aria-label="Recording" />}
        {recording && (
          <Button type="button" variant="ghost" onClick={onCancel} data-speaking-cancel>
            <X />
            Cancel
          </Button>
        )}
        {checking && <span className="text-sm text-gray-400" role="status">Checking…</span>}
        {takeUrl && !recording && !checking && <PlayTake url={takeUrl} hearing={hearing} onPlay={onStopHearing} />}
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

      {result && !checking && micOff && <SpeakingResult segment={segment} attempt={result} tries={tries} onHear={onHear} />}
    </div>
  );
}

function PlayTake({ url, hearing, onPlay }: { url: string; hearing: boolean; onPlay: () => void }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  // Never both voices at once.
  useEffect(() => {
    if (hearing) audioRef.current?.pause();
  }, [hearing]);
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
            onPlay();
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

/** The text with the wrong words marked. Tap a sentence to hear the original. */
function HighlightedText({ segment, attempt, onHear }: { segment: SpeakingSegment; attempt?: SpeakingAttempt; onHear?: (sentence: number) => void }) {
  const issues = useMemo(() => new Map((attempt?.wordIssues ?? []).map((i) => [i.index, i])), [attempt]);
  // Word issues count words from the start of the part, across its sentences.
  const sentences = useMemo(() => {
    let from = 0;
    return segment.sentences.map((s) => {
      const words = s.text.split(/\s+/).filter(Boolean).map((text, i) => ({ text, index: from + i }));
      from += words.length;
      return { id: s.id, words };
    });
  }, [segment]);
  return (
    <p className="text-[15px] leading-relaxed text-gray-100">
      {sentences.map((s, n) => (
        <React.Fragment key={s.id}>
          {n > 0 && ' '}
          <span
            data-speaking-sentence={n}
            title={onHear && 'Hear the original'}
            onClick={onHear && (() => onHear(n))}
            className={cn(onHear && 'cursor-pointer rounded-[3px] hover:bg-gray-800/60')}
          >
            {s.words.map((w, i) => {
              const issue = issues.get(w.index);
              return (
                <React.Fragment key={w.index}>
                  {i > 0 && ' '}
                  {issue ? (
                    <span
                      data-word-issue={issue.kind}
                      title={issue.kind === 'missing' ? 'Missing' : `Heard "${issue.heard}"`}
                      className={cn(
                        issue.kind === 'missing'
                          ? 'text-gray-500 line-through'
                          : 'rounded-[3px] bg-gray-700 px-1 text-gray-100'
                      )}
                    >
                      {w.text}
                    </span>
                  ) : (
                    w.text
                  )}
                </React.Fragment>
              );
            })}
          </span>
        </React.Fragment>
      ))}
    </p>
  );
}
