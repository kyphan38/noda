import { toRemember } from '@/lib/write/remember';
import type { Writing } from '@/lib/write/types';

/** The short notes under a finished text: mistakes, new words, more natural sentences. */
export function WriteRemember({ parts }: { parts: Writing[] }) {
  const { fixes, words, better } = toRemember(parts);
  if (fixes.length + words.length + better.length === 0) return null;
  return (
    <section aria-label="What to remember" className="space-y-4 border-t border-gray-800 pt-5 text-sm">
      <div>
        <h3 className="font-medium text-gray-100">What to remember</h3>
        {fixes.length + words.length > 0 && <p className="text-xs text-gray-500">Mistakes and new words also come back in Review.</p>}
      </div>
      {fixes.length > 0 && (
        <Notes label="Mistakes">
          {fixes.map((f, i) => (
            <li key={i}>
              <span className="text-gray-500 line-through">{f.wrong}</span> → <span className="text-gray-100">{f.right}</span>
              {f.why && <span className="block text-xs text-gray-400">{f.why}</span>}
            </li>
          ))}
        </Notes>
      )}
      {words.length > 0 && (
        <Notes label="New words">
          {words.map((w) => (
            <li key={w.en}>
              <span className="text-gray-100">{w.en}</span> <span className="text-gray-400">= {w.vi}</span>
            </li>
          ))}
        </Notes>
      )}
      {better.length > 0 && (
        <Notes label="Correct, but people often say">
          {better.map((b, i) => (
            <li key={i}>
              <span className="block text-gray-500">{b.mine}</span>
              <span className="text-gray-100">{b.better}</span>
            </li>
          ))}
        </Notes>
      )}
    </section>
  );
}

function Notes({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs text-gray-500">{label}</p>
      <ul className="space-y-2 break-words">{children}</ul>
    </div>
  );
}
