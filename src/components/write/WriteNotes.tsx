import type { WriteFact, WriteGoal } from '@/lib/write/types';
import { findSmells, type Smell } from '@/lib/write/smell';

const smellText = (s: Smell) =>
  ({
    word: `“${s.text}” is a word AI loves. Is it yours?`,
    phrase: `“${s.text}” is a stock phrase. Say it your way.`,
    not_but: '“Not just X, but Y” sounds like AI. Say it straight.',
    triples: 'Many lists of three. Keep the one that matters.',
    tail: `“${s.text.replace(/^, /, '')}”: AI likes this ending. Stop earlier, or start a new sentence.`,
    dash: 'Long dashes look like AI. A dot or a comma works.',
    flat: 'All sentences are the same length. Make one short.',
    stiff: "No short forms here. In chat, people write it's and don't.",
  })[s.kind];

/** Up to 3 gentle notes about words that sound like AI. No AI call. */
export function SmellNotes({ text, casual }: { text: string; casual: boolean }) {
  const smells = findSmells(text, casual).slice(0, 3);
  if (smells.length === 0) return null;
  return (
    <ul className="space-y-1 text-xs text-gray-400">
      {smells.map((s, i) => (
        <li key={i}>{smellText(s)}</li>
      ))}
    </ul>
  );
}

/** What the text had to do: done or missing, with a question for what is missing. */
export function GoalNotes({ goals = [], facts = [] }: { goals?: WriteGoal[]; facts?: WriteFact[] }) {
  return (
    <>
      {goals.length > 0 && (
        <section aria-label="Goals">
          <p className="text-xs text-gray-500">Goals</p>
          <ul className="space-y-1.5 pt-0.5">
            {goals.map((g) => (
              <li key={g.goal} className="flex items-start justify-between gap-3 text-sm">
                <span className="min-w-0">
                  <span className={g.met ? 'text-gray-400' : 'text-gray-100'}>{g.goal}</span>
                  {!g.met && g.ask && <span className="block text-gray-300">{g.ask}</span>}
                </span>
                <span className={`shrink-0 ${g.met ? 'text-gray-500' : 'font-medium text-gray-100'}`}>{g.met ? 'Done' : 'Missing'}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {facts.length > 0 && (
        <section aria-label="Check the facts">
          <p className="text-xs text-gray-500">Check the facts</p>
          {facts.map((f) => (
            <p key={f.quote} className="text-sm text-gray-100">
              You wrote “{f.quote}”. The task says “{f.task}”.
            </p>
          ))}
        </section>
      )}
    </>
  );
}
