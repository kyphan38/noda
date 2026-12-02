'use client';

import { useEffect, useRef } from 'react';

import { pendingTurnState } from '@/lib/talk/pending-turn';
import { getTalkStore } from '@/lib/talk/store';
import type { TalkSession } from '@/lib/talk/types';

/** While the server still checks an answer from before a reload, re-read the session until it is done. */
export function usePendingTurn(sessionId: string | null, active: boolean, onDone: (s: TalkSession) => void) {
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  });
  useEffect(() => {
    if (!active || !sessionId) return;
    let alive = true;
    const t = setInterval(() => {
      void getTalkStore()
        .getSession(sessionId)
        .catch(() => null)
        .then((s) => {
          if (alive && s && pendingTurnState(s, Date.now()) !== 'running') onDoneRef.current(s);
        });
    }, 3000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [sessionId, active]);
}
