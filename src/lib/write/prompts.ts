// noda - Write: built-in tasks. A form (say you are late, a bug ticket...) holds the goals,
// the outline and useful phrases; its prompts are different situations for the same form.
// The forms are in forms-life.ts and forms-work.ts.
// Every text here goes through findSmells in a test.
import { LIFE_FORMS } from './forms-life';
import { WORK_FORMS } from './forms-work';
import { PARTS, type WriteChannel, type WriteHelp, type Writing } from './types';

export type WriteGroup = 'daily' | 'people' | 'services' | 'chat' | 'email' | 'plain' | 'code' | 'tickets' | 'incidents' | 'ops' | 'plans' | 'career';
export const WRITE_GROUPS: { id: WriteGroup; label: string; side: 'Life' | 'Work' }[] = [
  { id: 'daily', label: 'Daily life', side: 'Life' },
  { id: 'people', label: 'Friends, family', side: 'Life' },
  { id: 'services', label: 'Shops, services', side: 'Life' },
  { id: 'chat', label: 'Team chat', side: 'Work' },
  { id: 'email', label: 'Work email', side: 'Work' },
  { id: 'plain', label: 'Explain it simply', side: 'Work' },
  { id: 'code', label: 'Code review', side: 'Work' },
  { id: 'tickets', label: 'Tickets', side: 'Work' },
  { id: 'incidents', label: 'Incidents', side: 'Work' },
  { id: 'ops', label: 'On-call', side: 'Work' },
  { id: 'plans', label: 'Decisions', side: 'Work' },
  { id: 'career', label: 'Career', side: 'Work' },
];
export const isLife = (group: WriteGroup) => WRITE_GROUPS.some((g) => g.id === group && g.side === 'Life');

export const HELP_LEVELS: { id: WriteHelp; label: string }[] = [
  { id: 1, label: 'Small steps' },
  { id: 2, label: 'Three parts' },
  { id: 3, label: 'Whole text' },
  { id: 4, label: 'Free' },
];

export type Form = {
  id: string;
  group: WriteGroup;
  channel?: WriteChannel;
  goals: string[];
  outline: [string, string, string];
  /** The same three parts as a question to answer: the short name alone is not clear enough. */
  asks: [string, string, string];
  phrases: string[];
  /** `asks`: its own questions, where the ones of the form are not clear for it. */
  prompts: { id: string; title: string; situation: string; facts?: string[]; asks?: [string, string, string] }[];
};

export type WritePrompt = Omit<Form['prompts'][number], 'asks'> & Pick<Form, 'group' | 'channel' | 'goals' | 'outline' | 'asks' | 'phrases'> & { form: string };

export const WRITE_PROMPTS: WritePrompt[] = [...LIFE_FORMS, ...WORK_FORMS].flatMap(({ id, prompts, ...form }) => prompts.map((p) => ({ ...p, ...form, asks: p.asks ?? form.asks, form: id })));

export const findPrompt = (id: string | undefined): WritePrompt | undefined => WRITE_PROMPTS.find((p) => p.id === id);

/** A task from the learner's own line: a plain outline that fits most messages, and no phrases. */
export const ownTask = (topic: string, id: string, group: WriteGroup): WritePrompt => ({
  id,
  form: 'own',
  group,
  title: topic,
  situation: 'Your own topic.',
  goals: ['Say the main thing first.', 'Give one real detail.', 'Leave out what the reader does not need.'],
  outline: ['The main thing', 'One detail or the reason', 'What comes next, or how it ended'],
  asks: ['What is the one thing the reader must know?', 'Why is it so? Or which one real detail helps the reader?', 'What happens now? For a story: how did it end?'],
  phrases: [],
});

/** The task of a piece: a built-in one, or the learner's own topic. */
export const taskOf = (w: Pick<Writing, 'promptId' | 'topic' | 'kind'>): WritePrompt | undefined =>
  findPrompt(w.promptId) ?? (w.topic && w.promptId ? ownTask(w.topic, w.promptId, w.kind === 'daily' ? 'daily' : 'chat') : undefined);

/**
 * The task as one text: kept on the piece and sent with the check. For one small part it
 * says so, with the end of what is already there, so the check does not ask for the rest.
 */
export function promptTextOf(p: WritePrompt, step?: number, prior = ''): string {
  const task = [`${p.title}. ${p.situation}`, ...(p.facts ? [`Facts: ${p.facts.join('; ')}.`] : [])].join(' ');
  if (step === undefined) return task;
  const before = prior ? ` Already written: "${prior.slice(-250)}"` : '';
  return `${task} This is only part ${step + 1} of ${p.outline.length}: ${p.outline[step]}. One or two sentences are enough; the other parts are not missing.${before}`;
}

/** Parts go on one line in a chat, and on their own lines in an email, a PR or a ticket. */
export const joinParts = (parts: readonly string[], channel?: WriteChannel) =>
  parts.map((t) => t.trim()).filter(Boolean).join(channel === undefined || channel === 'slack' ? ' ' : '\n');

/**
 * What the check needs besides the text: the goals, and for the last small part the parts
 * before it. An earlier part, or one paragraph written again, is not judged on the whole task.
 */
export function checkExtras(w: Pick<Writing, 'promptId' | 'topic' | 'kind' | 'step' | 'prior' | 'part'>): { goals: string[]; prior?: string } {
  const last = w.step === undefined || w.step === PARTS - 1;
  if (!last || w.part !== undefined) return { goals: [] };
  return { goals: taskOf(w)?.goals ?? [], ...(w.prior ? { prior: w.prior } : {}) };
}
