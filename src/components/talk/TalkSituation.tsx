import type { TalkScenario, TalkTopic } from '@/lib/talk/types';

/** A small "label ▸" line that opens to its content; no box. */
export function Fold({ label, open = false, children }: { label: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details className="group w-full text-[13px] text-gray-500 [&_summary::-webkit-details-marker]:hidden" open={open}>
      <summary className="cursor-pointer list-none hover:text-gray-300 max-md:py-2">
        {label} <span className="inline-block transition-transform group-open:rotate-90">▸</span>
      </summary>
      <div className="mt-1.5 text-sm text-gray-400">{children}</div>
    </details>
  );
}

/** Who you are in this talk, and your own notes. Open until the first answer. */
export function TalkSituation({ topic, scenario, open }: { topic: TalkTopic; scenario: TalkScenario; open: boolean }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1">
      <Fold label={scenario.title} open={open}>
        <p className="mb-1">Your situation. Use these facts in your answers.</p>
        <ul className="list-disc space-y-0.5 pl-5">
          {scenario.facts.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      </Fold>
      {topic.notes && (
        // A lesson's text starts closed: you talk about the clip from memory.
        <Fold label={topic.notesKind === 'stuck' ? 'What you wanted to say' : topic.notesKind === 'lesson' ? 'The clip' : 'Your notes'} open={open && topic.notesKind !== 'lesson'}>
          <p className="whitespace-pre-wrap">{topic.notes}</p>
        </Fold>
      )}
    </div>
  );
}
