'use client';

import { useEffect, useState } from 'react';

import { markPracticed } from '@/lib/db';
import { clearAudioDraft, loadAudioDraft, saveAudioDraft } from '@/lib/drafts/audioDraft';
import { userMessage } from '@/shared/errors/networkError';

/**
 * Sends one take for checking. The take is kept in IndexedDB until the check
 * succeeds, so after an error or a reload it can be sent again without recording.
 */
export function useDrillTake(key: string, check: (blob: Blob) => Promise<void>, fallbackError: string) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [kept, setKept] = useState<Blob | null>(null);

  useEffect(() => {
    let alive = true;
    void loadAudioDraft(key).then((b) => {
      if (alive) setKept(b);
    });
    return () => {
      alive = false;
    };
  }, [key]);

  const send = async (blob: Blob) => {
    setBusy(true);
    setError(null);
    await saveAudioDraft(key, blob);
    try {
      await check(blob);
      markPracticed('talk', key);
      setKept(null);
      await clearAudioDraft(key);
    } catch (e) {
      setError(userMessage(e, fallbackError));
      setKept(blob);
    } finally {
      setBusy(false);
    }
  };

  const drop = () => {
    setKept(null);
    setError(null);
    void clearAudioDraft(key);
  };

  return { busy, error, kept, send, resend: () => (kept ? send(kept) : Promise.resolve()), drop };
}

/** "Send again" for a take that was recorded but not checked. */
export function ResendTake({ onSend, onDrop }: { onSend: () => void; onDrop: () => void }) {
  return (
    <div className="flex justify-center gap-4 text-xs">
      <button type="button" onClick={onSend} className="text-gray-100 hover:text-white">
        Send again
      </button>
      <button type="button" onClick={onDrop} className="text-gray-500 hover:text-gray-100">
        Record again
      </button>
    </div>
  );
}
