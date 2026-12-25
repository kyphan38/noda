// noda - Write: one piece of writing (users/{uid}/writings/{id}) and its check.
// The check types mirror functions/src/lib/writeCheck.ts.
import type { TalkLevel } from '@/lib/talk/types';

export type WriteKind = 'daily' | 'work' | 'own' | 'lesson';
export type WriteChannel = 'slack' | 'email' | 'pr' | 'ticket' | 'incident';

/** Offsets into the checked text (`first`). */
export type Span = { start: number; end: number };
export type WriteMark = { sentence: Span; at: Span; pattern: string; hint: string; right: string; why: string };
export type WritePolish = { sentence: Span; better: string; why: string };
export type WriteGap = { sentence: Span; vi: string; en: string; example: string };
/** `ask`: a question that helps to add a missing goal. */
export type WriteGoal = { goal: string; met: boolean; ask: string };
/** `quote` (from the text) says something else than `task` (from the task). */
export type WriteFact = { quote: string; task: string };
/** `goals` and `facts` are missing on older checks. */
export type WriteCheck = { marks: WriteMark[]; polish: WritePolish[]; gaps: WriteGap[]; goals?: WriteGoal[]; facts?: WriteFact[]; order: string; question: string; good: string };

/**
 * How much to write at once, and how much help there is. 1: one or two sentences, checked
 * before the next part. 2: three small boxes, one check. 3: one box. 4: one box, no facts or goals.
 */
export type WriteHelp = 1 | 2 | 3 | 4;
/** Parts of a task on levels 1 and 2, one for each line of its outline. */
export const PARTS = 3;

/**
 * How a mark ended. self: fixed alone. kept: changed in another way, answer seen.
 * memory: right after seeing the answer. shown: still wrong after it. skipped: left as it was.
 */
export type Outcome = 'self' | 'kept' | 'memory' | 'shown' | 'skipped';

/** One finished card: the sentence as it is now, and how each of its marks ended. */
export type CardResult = { text: string; outcomes: Outcome[] };

export type Writing = {
  id: string;
  kind: WriteKind;
  channel?: WriteChannel;
  promptId?: string;
  /** The learner's own topic, one line; `promptId` then starts with "my-". */
  topic?: string;
  /** Copied, so a prompt that changes later does not spoil an old piece. */
  promptText: string;
  level: TalkLevel;
  /** 'own' has none. */
  help?: WriteHelp;
  /** The main point in one line, written before the text. */
  idea?: string;
  text: string;
  /** Level 1: which part this is (from 0), and the finished parts before it. */
  step?: number;
  prior?: string;
  /** Level 2: the three boxes. `text` is always all of them together. */
  parts?: string[];
  /** Written by the server with the check: the text it looked at. */
  first?: string;
  check?: WriteCheck;
  results?: CardResult[];
  status: 'draft' | 'checked' | 'done';
  /** Its mistakes are in the bank, so they are not counted twice. */
  banked?: boolean;
  /** Written again from an empty box: the piece it repeats. */
  redoOf?: string;
  /** For a long piece: only this paragraph (from 0) is written again. */
  part?: number;
  createdAt: number;
  updatedAt: number;
  doneAt?: number;
};

export const MIN_WORDS = 6;
export const MAX_CHARS = 3000;

export const countWords = (s: string) => s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
