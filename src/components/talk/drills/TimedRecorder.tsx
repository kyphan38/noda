'use client';

import { useEffect, useRef } from 'react';
import { Mic, Square } from 'lucide-react';

import { useVoiceRecorder } from '@/hooks/useVoiceRecorder';
import { stopSpeaking } from '@/lib/talk/speak';

/**
 * Record for up to `limit` seconds. Tap to stop and send. At the limit the take is kept
 * and the screen asks Send or Cancel; Cancel and Esc drop it at any time.
 */
export function TimedRecorder({ limit, busy, onBlob }: { limit: number; busy?: boolean; onBlob: (blob: Blob) => void }) {
  const rec = useVoiceRecorder({ maxMs: limit * 1000 });
  const onBlobRef = useRef(onBlob);
  useEffect(() => {
    onBlobRef.current = onBlob;
  }, [onBlob]);

  const send = async () => {
    const blob = await rec.stop();
    if (blob) onBlobRef.current(blob);
  };

  const start = async () => {
    stopSpeaking();
    await rec.start();
  };

  const recording = rec.status === 'recording';
  const { cancel } = rec;
  useEffect(() => {
    if (!recording && rec.status !== 'starting') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [recording, rec.status, cancel]);

  const left = Math.max(0, limit - Math.floor(rec.elapsedMs / 1000));
  return (
    <div className="flex flex-col items-center gap-2 py-2">
      <button
        type="button"
        aria-label={rec.limitReached ? 'Send' : recording ? 'Stop' : 'Record'}
        disabled={busy || rec.status === 'starting'}
        onClick={() => void (recording ? send() : start())}
        className={`flex h-14 w-14 items-center justify-center rounded-full transition-colors disabled:opacity-50 ${
          recording ? 'bg-red-500 text-white hover:bg-red-400' : 'bg-gray-100 text-gray-900 hover:bg-white'
        }`}
      >
        {recording ? <Square className="h-5 w-5" /> : <Mic className="h-6 w-6" />}
      </button>
      <p className="text-xs text-gray-500 tabular-nums">
        {busy ? (
          <span className="breathe">Checking…</span>
        ) : rec.limitReached ? (
          'Time is up. Tap to send'
        ) : recording ? (
          `${left}s left`
        ) : (
          `Up to ${limit}s`
        )}
      </p>
      {(recording || rec.status === 'starting') && (
        <button type="button" onClick={cancel} className="text-xs text-gray-500 hover:text-gray-300">
          Cancel
        </button>
      )}
      {rec.error && <p className="text-xs text-red-400">{rec.error}</p>}
    </div>
  );
}
