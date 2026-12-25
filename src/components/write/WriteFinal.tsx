'use client';

import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { GoalNotes, SmellNotes } from '@/components/write/WriteNotes';
import { fieldClass, plainTyping } from '@/components/write/WriteEditor';
import { findInternalData } from '@/lib/talk/internal-data';
import { withPrior } from '@/lib/write/progress';
import { MAX_CHARS, PARTS, type Writing } from '@/lib/write/types';

/**
 * The last version: your fixed text, the goals, one question about a missing detail, and up to
 * 2 smoother sentences to read. The last small part opens the parts before it too: a missing
 * goal often belongs there.
 */
export function WriteFinal({ piece, onChange, onFinish }: { piece: Writing; onChange: (p: Pick<Writing, 'text'> | Pick<Writing, 'prior'>) => void; onFinish: () => void }) {
  const { good, question, order, polish, goals, facts } = piece.check!;
  const small = piece.step !== undefined;
  const whole = piece.step === PARTS - 1 && piece.prior !== undefined;
  const found = findInternalData(`${piece.prior ?? ''}\n${piece.text}`);
  const notes = [
    { label: 'This part is good', text: good && `“${good}”` },
    { label: 'You can answer this in your text (not required)', text: question },
    { label: 'What to say first', text: order },
  ].filter((n) => n.text);
  return (
    <div className="space-y-5">
      <p className="text-sm text-gray-300">Last look. Read the notes, change what you want in the box, then tap Finish.</p>
      <GoalNotes goals={goals} facts={facts} />
      {notes.map((n) => (
        <div key={n.label}>
          <p className="text-xs text-gray-500">{n.label}</p>
          <p className="text-sm text-gray-100">{n.text}</p>
        </div>
      ))}
      {polish.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs text-gray-500">Correct, but people often say</p>
          {polish.map((p, i) => (
            <div key={i} className="text-sm">
              <p className="text-gray-500">{piece.first!.slice(p.sentence.start, p.sentence.end)}</p>
              <p className="text-gray-100">{p.better}</p>
              {p.why && <p className="text-xs text-gray-400">{p.why}</p>}
            </div>
          ))}
        </div>
      )}
      {/* Other levels show these before the check. */}
      {small && <SmellNotes text={whole ? withPrior(piece) : piece.text} casual={piece.channel === 'slack'} />}
      {whole && (
        <div className="space-y-1.5">
          <p className="text-xs text-gray-500">The parts before</p>
          <textarea
            aria-label="The parts before"
            value={piece.prior}
            maxLength={2 * MAX_CHARS}
            onChange={(e) => onChange({ prior: e.target.value })}
            {...plainTyping}
            className={`${fieldClass} field-sizing-content min-h-20 resize-none`}
          />
        </div>
      )}
      <div className="space-y-1.5">
        <p className="text-xs text-gray-500">{whole ? 'This part' : 'Your last version'}</p>
        <textarea
          aria-label="Your last version"
          rows={9}
          value={piece.text}
          maxLength={MAX_CHARS}
          onChange={(e) => onChange({ text: e.target.value })}
          {...plainTyping}
          className={`${fieldClass} field-sizing-content min-h-40 resize-none`}
        />
      </div>
      {found.length > 0 && <Notice>Remove {found.join(', ')} first. Until then this text stays on this device.</Notice>}
      <Button size="lg" className="w-full" disabled={!piece.text.trim() || found.length > 0} onClick={onFinish}>
        Finish
      </Button>
    </div>
  );
}
