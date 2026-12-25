'use client';

import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { fieldClass, plainTyping } from '@/components/write/WriteEditor';
import { findInternalData } from '@/lib/talk/internal-data';
import { MAX_CHARS, type Writing } from '@/lib/write/types';

/** The last version: your fixed text, one question about a missing detail, and up to 2 smoother sentences to read. */
export function WriteFinal({ piece, onChange, onFinish }: { piece: Writing; onChange: (text: string) => void; onFinish: () => void }) {
  const { good, question, order, polish } = piece.check!;
  const found = findInternalData(piece.text);
  const notes = [
    { label: 'Works well', text: good && `“${good}”` },
    { label: 'Add a detail', text: question },
    { label: 'Order', text: order },
  ].filter((n) => n.text);
  return (
    <div className="space-y-5">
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
      <div className="space-y-1.5">
        <p className="text-xs text-gray-500">Your last version</p>
        <textarea
          aria-label="Your last version"
          rows={9}
          value={piece.text}
          maxLength={MAX_CHARS}
          onChange={(e) => onChange(e.target.value)}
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
