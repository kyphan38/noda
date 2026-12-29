'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import { ModalShell } from '@/components/ModalShell';
import { SegmentBody } from '@/components/SpeakingCheckSegment';
import { Button } from '@/components/ui/button';
import { useVoiceRecorder } from '@/hooks/useVoiceRecorder';
import { listSpeakingAttemptsFirestore, recordSoundChecks } from '@/lib/db';
import { playRange, playRangeStore, stopPlayback } from '@/lib/lesson-session';
import type { ShadowingMediaSource } from '@/lib/shadowingAnalysis';
import { requestSpeakingCheck } from '@/lib/speakingCheck';
import { buildSpeakingSegments, type SpeakingSegment } from '@/lib/speakingSegments';
import { cn } from '@/lib/utils';
import type { Sentence, SpeakingAttempt } from '@/types';
import { NETWORK_MESSAGE, isNetworkError } from '@/shared/errors/networkError';

function errorMessage(e: unknown): string {
  if (isNetworkError(e)) return NETWORK_MESSAGE;
  const msg = e instanceof Error ? e.message : '';
  return msg && msg.length < 120 ? msg : 'The check failed, try again.';
}

/** The server heard no voice: the same take would fail again. */
const isSilentTake = (e: unknown) => (e as { code?: unknown } | null)?.code === 'functions/failed-precondition';

export interface SpeakingCheckModalProps {
  lessonId: string;
  transcript: Sentence[];
  media: ShadowingMediaSource;
  onClose: () => void;
}

/**
 * Speaking check: the lesson split into 30-50 word segments; record each one and
 * get a score and the top fixes, and hear the original again. Opened from the player in Shadowing mode.
 */
export function SpeakingCheckModal({ lessonId, transcript, media, onClose }: SpeakingCheckModalProps) {
  const segments = useMemo(() => buildSpeakingSegments(transcript), [transcript]);
  const [attempts, setAttempts] = useState<SpeakingAttempt[]>([]);
  const [selected, setSelected] = useState(0);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [take, setTake] = useState<{ segmentId: string; url: string } | null>(null);
  const lastBlob = useRef<{ segmentId: string; blob: Blob } | null>(null);
  /** Segment whose failed take can be sent again. */
  const [keptFor, setKeptFor] = useState<string | null>(null);
  const recorder = useVoiceRecorder();
  const listRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let live = true;
    listSpeakingAttemptsFirestore(lessonId)
      // A check can finish before the history loads: keep its result.
      .then((list) => live && setAttempts((prev) => [...list.filter((a) => !prev.some((p) => p.id === a.id)), ...prev]))
      .catch(() => {
        // History is a nice-to-have; the check itself still works without it.
      });
    return () => {
      live = false;
    };
  }, [lessonId]);

  useEffect(() => () => {
    if (take) URL.revokeObjectURL(take.url);
  }, [take]);

  const bySegment = useMemo(() => {
    const texts = new Map(segments.map((s) => [s.id, s.text]));
    const map = new Map<string, SpeakingAttempt[]>();
    for (const a of attempts) {
      // A result belongs to the text it was made for; after a transcript edit it no longer lines up.
      if (a.referenceText !== texts.get(a.segmentId)) continue;
      const list = map.get(a.segmentId) ?? [];
      list.push(a);
      map.set(a.segmentId, list);
    }
    return map;
  }, [attempts, segments]);

  const summary = useMemo(() => {
    const latest = segments
      .map((s) => bySegment.get(s.id)?.at(-1))
      .filter((a): a is SpeakingAttempt => !!a);
    const avg = latest.length ? Math.round(latest.reduce((n, a) => n + a.score, 0) / latest.length) : null;
    return { done: latest.length, avg };
  }, [segments, bySegment]);

  const segment = segments[selected] as SpeakingSegment | undefined;
  const segmentAttempts = segment ? bySegment.get(segment.id) ?? [] : [];
  const busy = checking || recorder.status !== 'idle';

  // The original plays in the lesson's own player, at its speed.
  const hearing = useSyncExternalStore(playRangeStore.subscribe, playRangeStore.get, () => null) !== null;
  const stopHearing = useCallback(() => {
    if (playRangeStore.get()) stopPlayback();
  }, []);
  useEffect(() => stopHearing, [stopHearing]);
  const hear = (sentence: number | null) => {
    if (!segment) return;
    const from = sentence === null ? segment : segment.sentences[sentence] ?? segment;
    playRange(from.start, from.end);
  };

  const select = useCallback(
    (i: number) => {
      if (busy) return;
      stopHearing();
      setSelected(i);
      setCheckError(null);
    },
    [busy, stopHearing]
  );

  // Keep the open segment in view when moving with Next.
  useEffect(() => {
    listRef.current?.querySelector(`[data-segment-index="${selected}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  /** Checks a take; a failed one is kept so it can be sent again without recording. */
  const check = async (blob: Blob) => {
    if (!segment) return;
    lastBlob.current = { segmentId: segment.id, blob };
    setChecking(true);
    setCheckError(null);
    try {
      const attempt = await requestSpeakingCheck(lessonId, segment, media, blob);
      lastBlob.current = null;
      setKeptFor(null);
      if (mountedRef.current) setAttempts((prev) => [...prev, attempt]);
      // Also when the box was closed meanwhile. The score is saved either way, so this never fails the check.
      recordSoundChecks(attempt.checks).catch((e) => console.warn('[known-sounds] count failed', e));
    } catch (e) {
      if (mountedRef.current) {
        setCheckError(errorMessage(e));
        if (!isSilentTake(e)) setKeptFor(segment.id);
      }
    } finally {
      if (mountedRef.current) setChecking(false);
    }
  };
  const resend = () => {
    const kept = lastBlob.current;
    if (kept && segment && kept.segmentId === segment.id) void check(kept.blob);
  };

  const onRecord = useCallback(async () => {
    if (!segment) return;
    if (recorder.status === 'recording') {
      const blob = await recorder.stop();
      if (!blob) return;
      setTake((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return { segmentId: segment.id, url: URL.createObjectURL(blob) };
      });
      await check(blob);
      return;
    }
    stopHearing();
    setCheckError(null);
    lastBlob.current = null;
    setKeptFor(null);
    await recorder.start();
    // check is stable for one segment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [segment, recorder, lessonId, media, stopHearing]);

  const close = useCallback(() => {
    // A check in flight goes on: the server saves its result, and it is in the history next time.
    recorder.cancel();
    onClose();
  }, [recorder, onClose]);

  return (
    <ModalShell
      onClose={close}
      labelledBy="noda-speaking-title"
      backdropClassName="bg-black/80 z-[200] p-3 sm:p-4 backdrop-blur-sm"
      panelClassName="bg-gray-900 border border-gray-800 rounded-xl w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden"
      closeOnBackdrop={!busy}
      portal
    >
      <div className="flex items-start justify-between gap-3 border-b border-gray-800 px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h3 id="noda-speaking-title" className="text-lg font-semibold text-white">
            Speaking check
          </h3>
          <p className="text-xs text-gray-400" data-speaking-summary>
            {summary.done}/{segments.length} parts
            {summary.avg !== null && ` · Average ${summary.avg}`}
          </p>
        </div>
        <Button variant="word" size="sm" className="-mr-2.5" onClick={close}>
          Close
        </Button>
      </div>

      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-x-none px-3 py-3 sm:px-4">
        {segments.length === 0 && <p className="px-1 text-sm text-gray-400">No text to read.</p>}
        <ol className="grid grid-cols-[minmax(0,1fr)] gap-2">
          {segments.map((s, i) => {
            const last = bySegment.get(s.id)?.at(-1);
            const open = i === selected;
            return (
              <li
                key={s.id}
                data-segment-index={i}
                className={cn('rounded-lg border', open ? 'border-gray-600 bg-gray-800/40' : 'border-gray-800')}
              >
                <button
                  type="button"
                  onClick={() => select(i)}
                  disabled={busy && !open}
                  aria-expanded={open}
                  className="flex w-full items-center gap-3 px-3 py-2 text-left disabled:opacity-50"
                >
                  <span className="w-5 shrink-0 font-mono text-xs text-gray-500">{i + 1}</span>
                  <span className={cn('min-w-0 flex-1 text-sm text-gray-300', !open && 'truncate')}>
                    {open ? '' : s.text}
                  </span>
                  {last && (
                    <span className="shrink-0 rounded-md bg-gray-800 px-1.5 py-0.5 font-mono text-xs text-gray-200">
                      {last.score}
                    </span>
                  )}
                </button>
                {open && (
                  <SegmentBody
                    segment={s}
                    tries={segmentAttempts}
                    recorderStatus={recorder.status}
                    elapsedMs={recorder.elapsedMs}
                    timeUp={recorder.limitReached}
                    checking={checking}
                    error={checkError ?? recorder.error}
                    takeUrl={take?.segmentId === s.id ? take.url : null}
                    hearing={hearing}
                    onHear={hear}
                    onStopHearing={stopHearing}
                    onRecord={() => void onRecord()}
                    onCancel={recorder.cancel}
                    onResend={checkError && keptFor === s.id ? resend : undefined}
                    onNext={i < segments.length - 1 ? () => select(i + 1) : undefined}
                  />
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </ModalShell>
  );
}
