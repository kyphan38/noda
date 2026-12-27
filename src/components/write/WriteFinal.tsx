'use client';

import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { SmellNotes, ToFix } from '@/components/write/WriteNotes';
import { fieldClass, plainTyping } from '@/components/write/WriteEditor';
import { findInternalData } from '@/lib/talk/internal-data';
import { withPrior } from '@/lib/write/progress';
import { findSmells } from '@/lib/write/smell';
import { MAX_CHARS, PARTS, type Writing } from '@/lib/write/types';

/**
 * The last version. What is missing comes first, then the box; praise, smoother sentences and
 * the met goals are read under the button. The last small part opens the parts before it too:
 * a missing goal often belongs there.
 */
export function WriteFinal({ piece, onChange, onFinish }: { piece: Writing; onChange: (p: Pick<Writing, 'text'> | Pick<Writing, 'prior'>) => void; onFinish: () => void }) {
  const { good, question, order, polish, goals, facts } = piece.check!;
  const small = piece.step !== undefined;
  const whole = piece.step === PARTS - 1 && piece.prior !== undefined;
  const found = findInternalData(`${piece.prior ?? ''}\n${piece.text}`);
  const notes = [
    { label: 'Good', text: good && `“${good}”` },
    { label: 'You could also answer', text: question },
    { label: 'Say first', text: order },
  ].filter((n) => n.text);
  const met = (goals ?? []).filter((g) => g.met);
  // Other levels show these before the check.
  const smellsIn = small ? (whole ? withPrior(piece) : piece.text) : '';
  const casual = piece.channel === 'slack';
  const hasNotes = notes.length > 0 || polish.length > 0 || met.length > 0 || (small && findSmells(smellsIn, casual).length > 0);
  return (
    <div className="space-y-6">
      <ToFix goals={goals} facts={facts} />
      <div className="space-y-3">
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
          {whole && <p className="text-xs text-gray-500">This part</p>}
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
        <Button size="main" disabled={!piece.text.trim() || found.length > 0} onClick={onFinish}>
          Finish
        </Button>
      </div>
      {hasNotes && (
        <div className="space-y-4 border-t border-gray-800 pt-5 text-sm text-gray-400">
          {notes.map((n) => (
            <div key={n.label}>
              <p className="text-xs text-gray-500">{n.label}</p>
              <p>{n.text}</p>
            </div>
          ))}
          {polish.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-gray-500">People often say</p>
              {polish.map((p, i) => (
                <div key={i}>
                  <p className="text-gray-500">{piece.first!.slice(p.sentence.start, p.sentence.end)}</p>
                  <p className="text-gray-100">{p.better}</p>
                  {p.why && <p className="text-xs">{p.why}</p>}
                </div>
              ))}
            </div>
          )}
          {small && <SmellNotes text={smellsIn} casual={casual} />}
          {met.length > 0 && (
            <div>
              <p className="text-xs text-gray-500">Goals met</p>
              {met.map((g) => (
                <p key={g.goal}>{g.goal}</p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
