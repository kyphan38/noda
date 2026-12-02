import type { ReplyKind } from './session';
import type { TalkSession, TalkTurn, TalkTurnResult } from './types';

export type TurnLine = { text: string; curveball: boolean; ideas: string[]; kind?: ReplyKind };

/** The saved turn and the next line for one checked answer. */
export function applyTurnResult(session: TalkSession, line: TurnLine, result: TalkTurnResult, replyKind: ReplyKind) {
  const turn: TalkTurn = {
    ai: { text: line.text, curveball: line.curveball, ...(line.kind ? { kind: line.kind } : {}) },
    ideas: line.ideas,
    transcript: result.transcript,
    seconds: result.seconds,
    review: result.review,
    usedPhraseIds: result.usedPhraseIds,
  };
  const reply: TurnLine = { text: result.reply.text, curveball: result.reply.curveball, ideas: result.reply.ideas, kind: replyKind };
  return { session: { ...session, turns: [...session.turns, turn], next: reply }, reply };
}

/**
 * What the server says about the answer waiting on this session: a finished check
 * to apply, a check still running, or nothing (a stale or missing mark).
 */
export function pendingTurnState(session: TalkSession, now: number): 'result' | 'running' | null {
  const p = session.pendingTurn;
  if (!p || p.index !== session.turns.length || session.endedAt) return null;
  if (p.result) return 'result';
  return typeof p.until === 'number' && p.until > now ? 'running' : null;
}
