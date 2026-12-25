'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { bankWriting, creditWords, deleteWriting, getWriting, keepWords, markPracticed, requestWriteCheck, saveWriting } from '@/lib/db';
import { friendlyError, isConnectionError } from '@/lib/talk/errors';
import { findInternalData } from '@/lib/talk/internal-data';
import { removeLocal, writeLocal } from '@/lib/write/local';
import { realUseInWriting, wordsMissedIn } from '@/lib/vocab/collect';
import { settle } from '@/lib/write/progress';
import type { Writing } from '@/lib/write/types';

const SAVE_DELAY_MS = 2000;
/** Offline, a Firestore write waits for the network: the check must not wait with it. */
const SAVE_WAIT_MS = 4000;

const isEmpty = (w: Writing) => w.status === 'draft' && !w.text.trim() && !w.idea?.trim();
/** "My text" leaves this device only with the check, and private data never does. */
const maySave = (w: Writing) => (w.kind !== 'own' || !!w.check) && findInternalData(`${w.topic ?? ''}\n${w.idea ?? ''}\n${w.text}`).length === 0;

/** One open piece: on this device at once, in Firestore after a short pause. */
export function useWriting(initial: Writing, watch: string | null) {
  const [piece, setPiece] = useState(initial);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(initial);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gone = useRef(false);

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const w = latest.current;
    if (gone.current || isEmpty(w) || !maySave(w)) return;
    try {
      await saveWriting(w);
      if (latest.current === w) removeLocal(w.id);
    } catch (e) {
      // The copy on this device stays and is saved with the next change.
      console.warn('[write] save failed', e);
    }
  }, []);

  const change = useCallback(
    (patch: Partial<Writing>) => {
      const next = { ...latest.current, ...patch, updatedAt: Date.now() };
      latest.current = next;
      setPiece(next);
      if (isEmpty(next)) removeLocal(next.id);
      else writeLocal(next);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), SAVE_DELAY_MS);
    },
    [flush],
  );

  // Leaving the page or the piece: save what waits.
  useEffect(() => {
    const onHide = () => {
      if (timer.current) void flush();
    };
    window.addEventListener('pagehide', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      onHide();
    };
  }, [flush]);

  // Once per finished piece; opened again later when the network was gone.
  const toBank = piece.status === 'done' && !piece.banked;
  useEffect(() => {
    if (!toBank) return;
    bankWriting(latest.current)
      .then(() => {
        const w = latest.current;
        void creditWords(realUseInWriting(w)).then(() => keepWords(wordsMissedIn(w)));
        if (!gone.current) change({ banked: true });
      })
      .catch((e) => console.warn('[write] mistake bank save failed', e));
  }, [toBank, change]);

  const check = useCallback(async () => {
    setError(null);
    setChecking(true);
    const done = (r: Pick<Writing, 'first' | 'check'>) => {
      change({ first: r.first, check: r.check, text: r.first, status: 'checked', results: [] });
      markPracticed('write', latest.current.id);
    };
    try {
      await Promise.race([flush(), new Promise((r) => setTimeout(r, SAVE_WAIT_MS))]);
      done(await requestWriteCheck(latest.current, watch));
    } catch (e) {
      // The reply may be lost while the server did save the check.
      const saved = isConnectionError(e) ? await getWriting(latest.current.id).catch(() => null) : null;
      if (saved?.check) done(settle(saved));
      else setError(isConnectionError(e) ? 'Connection problem. Your text is safe here: try again.' : friendlyError(e));
    } finally {
      setChecking(false);
    }
  }, [change, flush, watch]);

  /** Deletes this piece and the other parts of the same text. */
  const remove = useCallback(async (parts: readonly Writing[]) => {
    gone.current = true;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    try {
      const all = [latest.current, ...parts.filter((p) => p.id !== latest.current.id)];
      // My text that was never checked is only on this device.
      await Promise.all(all.filter((w) => w.kind !== 'own' || w.check).map((w) => deleteWriting(w.id)));
      all.forEach((w) => removeLocal(w.id));
      return true;
    } catch {
      gone.current = false;
      setError('Could not delete it. Try again.');
      return false;
    }
  }, []);

  return { piece, checking, error, change, check, remove };
}
