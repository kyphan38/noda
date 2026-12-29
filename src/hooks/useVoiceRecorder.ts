"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { SPEAKING_MAX_RECORDING_MS } from '@/constants';

export type RecorderStatus = 'idle' | 'starting' | 'recording';

/** Opus in WebM on Chrome/Firefox, AAC in MP4 on Safari. ffmpeg on the server reads both. */
function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  return ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find((t) =>
    MediaRecorder.isTypeSupported(t)
  );
}

/**
 * Microphone recording with MediaRecorder. `start()` asks for the mic; `stop()`
 * resolves with the recording. The mic is released after every take so the
 * browser's recording indicator goes away between takes.
 *
 * At the time limit the mic stops but the take is kept: status stays 'recording'
 * (with `limitReached`), so the screen's own Stop sends it and Cancel drops it.
 */
export function useVoiceRecorder({ maxMs = SPEAKING_MAX_RECORDING_MS }: { maxMs?: number } = {}) {
  const [status, setStatus] = useState<RecorderStatus>('idle');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [limitReached, setLimitReached] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const resolveRef = useRef<((blob: Blob | null) => void) | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const limitRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // A take stopped by the time limit, waiting for stop() (send) or cancel().
  const heldRef = useRef<Blob | null>(null);
  // Bumped by cancel(): a start() still waiting for the mic sees it and gives up.
  const attemptRef = useRef(0);

  const release = useCallback(() => {
    if (tickRef.current) clearInterval(tickRef.current);
    if (limitRef.current) clearTimeout(limitRef.current);
    tickRef.current = null;
    limitRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    recorderRef.current = null;
  }, []);

  const stop = useCallback((): Promise<Blob | null> => {
    const held = heldRef.current;
    if (held) {
      heldRef.current = null;
      setLimitReached(false);
      setStatus('idle');
      return Promise.resolve(held);
    }
    const recorder = recorderRef.current;
    // A second tap on Stop: the first one gets the take.
    if (!recorder || resolveRef.current) return Promise.resolve(null);
    return new Promise((resolve) => {
      resolveRef.current = resolve;
      // Already stopping (the time limit a moment ago): onstop is on its way with the take.
      if (recorder.state !== 'inactive') recorder.stop();
    });
  }, []);

  const start = useCallback(async (): Promise<boolean> => {
    if (recorderRef.current || heldRef.current) return false;
    const attempt = ++attemptRef.current;
    setError(null);
    setLimitReached(false);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Recording is not supported in this browser.');
      return false;
    }
    setStatus('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
      });
      if (attempt !== attemptRef.current) {
        // Cancelled while the browser was asking for the mic.
        stream.getTracks().forEach((t) => t.stop());
        return false;
      }
      streamRef.current = stream;
      const mimeType = pickMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || mimeType || 'audio/webm' });
        chunksRef.current = [];
        release();
        const resolve = resolveRef.current;
        resolveRef.current = null;
        if (resolve) {
          setStatus('idle');
          resolve(blob.size > 0 ? blob : null);
        } else if (heldRef.current === null && attempt === attemptRef.current && blob.size > 0) {
          // Stopped by the time limit: keep the take until stop() or cancel().
          heldRef.current = blob;
          setLimitReached(true);
        } else {
          setStatus('idle');
        }
      };
      recorder.onerror = () => {
        if (attempt !== attemptRef.current) return;
        attemptRef.current++;
        const resolve = resolveRef.current;
        resolveRef.current = null;
        release();
        setStatus('idle');
        setError('Recording stopped, try again.');
        resolve?.(null);
      };
      recorder.start();
      const startedAt = performance.now();
      setElapsedMs(0);
      tickRef.current = setInterval(() => setElapsedMs(performance.now() - startedAt), 200);
      limitRef.current = setTimeout(() => {
        if (recorder.state !== 'inactive') recorder.stop();
      }, maxMs);
      setStatus('recording');
      return true;
    } catch (e) {
      if (attempt !== attemptRef.current) return false;
      release();
      setStatus('idle');
      const name = e instanceof DOMException ? e.name : '';
      setError(
        name === 'NotAllowedError'
          ? 'Microphone access is blocked. Allow it in the browser settings.'
          : name === 'NotFoundError'
            ? 'No microphone found.'
            : 'Could not start recording.'
      );
      return false;
    }
  }, [release, maxMs]);

  /** Drops the current take without returning it. */
  const cancel = useCallback(() => {
    const recorder = recorderRef.current;
    attemptRef.current++;
    heldRef.current = null;
    setLimitReached(false);
    resolveRef.current = null;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    else release();
    setStatus('idle');
  }, [release]);

  useEffect(() => cancel, [cancel]);

  return { status, elapsedMs, error, limitReached, start, stop, cancel };
}
