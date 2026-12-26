'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { SmellNotes } from '@/components/write/WriteNotes';
import { findInternalData } from '@/lib/talk/internal-data';
import { joinParts, taskOf } from '@/lib/write/prompts';
import { countWords, MAX_CHARS, MIN_WORDS, PARTS, type WriteChannel, type Writing } from '@/lib/write/types';

const CHANNELS: { id: WriteChannel; label: string }[] = [
  { id: 'slack', label: 'Slack' },
  { id: 'email', label: 'Email' },
  { id: 'pr', label: 'PR' },
  { id: 'ticket', label: 'Ticket' },
  { id: 'incident', label: 'Incident' },
];

export const fieldClass =
  'w-full rounded-lg border border-gray-700 bg-transparent px-3 py-2.5 text-base leading-relaxed text-gray-100 placeholder:text-gray-500 focus:border-gray-500 focus:outline-none';
/** The browser must not write or fix the text either. */
export const plainTyping = { spellCheck: false, autoCorrect: 'off', autoComplete: 'off', 'data-gramm': 'false' } as const;

/** The mistake to look out for, with the learner's last one. */
export type Watch = { pattern: string; label: string; wrong?: string; right?: string };

type Props = { piece: Writing; watch: Watch | null; checking: boolean; error: string | null; onChange: (p: Partial<Writing>) => void; onCheck: () => void };

/** The empty box. No word is suggested while you type; before the check you read it once more. */
export function WriteEditor({ piece, watch, checking, error, onChange, onCheck }: Props) {
  const [reading, setReading] = useState(false);
  const [met, setMet] = useState<number[]>([]);
  const prompt = taskOf(piece);
  const own = piece.kind === 'own';
  const small = piece.step !== undefined && prompt !== undefined;
  const inParts = piece.help === 2 && prompt !== undefined && piece.part === undefined;
  const parts = inParts ? (piece.parts ?? ['']) : [];
  const setPart = (i: number, t: string) => {
    const next = parts.map((x, k) => (k === i ? t : x));
    onChange({ parts: next, text: joinParts(next, piece.channel) });
  };
  // Written again: no phrases, whatever the level is.
  const guided = (small || inParts) && !piece.redoOf;
  const goals = piece.help === 4 || (small && piece.part !== undefined) ? [] : (prompt?.goals ?? []);
  const words = countWords(piece.text);
  const found = findInternalData(`${piece.topic ?? ''}\n${piece.idea ?? ''}\n${piece.text}`);

  return (
    <div className="space-y-4">
      {own ? (
        <div className="space-y-2">
          <p className="text-sm text-gray-400">Paste what you are about to send. Take out names of people and customers first.</p>
          <select
            aria-label="Where it goes"
            value={piece.channel ?? ''}
            onChange={(e) => onChange({ channel: (e.target.value || undefined) as WriteChannel | undefined })}
            className="rounded-lg border border-gray-800 bg-transparent py-1 pl-2.5 pr-1 text-sm text-gray-300 focus:border-gray-500 focus:outline-none"
          >
            <option value="">Something else</option>
            {CHANNELS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div className="space-y-2 text-sm">
          {!piece.topic && <p className="text-gray-300">{prompt?.situation ?? piece.promptText}</p>}
          {piece.part !== undefined && <p className="font-medium text-gray-100">Write only part {piece.part + 1} again.</p>}
          {piece.help !== 4 && prompt?.facts && <Bullets items={prompt.facts} />}
          {goals.length > 0 && !reading && (
            <div className="text-gray-400">
              <p className="text-xs text-gray-500">{small ? 'Goals for the whole text, all 3 parts' : 'Goals'}</p>
              <Bullets items={goals} />
            </div>
          )}
          {guided && prompt && prompt.phrases.length > 0 && (
            <div className="space-y-1 text-gray-400">
              <p className="text-xs text-gray-500">Phrases you can use, if they fit</p>
              <p>{prompt.phrases.join(' · ')}</p>
            </div>
          )}
        </div>
      )}

      {!own && piece.help === 3 && (
        <input
          aria-label="Main point"
          placeholder="Main point in one line (optional)"
          value={piece.idea ?? ''}
          maxLength={200}
          disabled={checking}
          onChange={(e) => onChange({ idea: e.target.value })}
          {...plainTyping}
          className={`${fieldClass} py-2`}
        />
      )}

      {watch && (
        <div>
          <p className="text-xs text-gray-500">Your most common mistake: {watch.label}</p>
          {watch.wrong && (
            <p className="text-sm text-gray-400">
              Last time: <span className="line-through">{watch.wrong}</span> → {watch.right}
            </p>
          )}
        </div>
      )}

      {small && piece.prior && (
        <div>
          <p className="text-xs text-gray-500">Your text so far</p>
          <p className="whitespace-pre-wrap text-sm text-gray-400">{piece.prior}</p>
        </div>
      )}
      {small && (
        <div className="space-y-1">
          <p className="text-sm font-medium text-gray-100">
            <span className="mr-2 text-xs font-normal text-gray-500 tabular-nums">
              {piece.step! + 1}/{PARTS}
            </span>
            {prompt.outline[piece.step!]}
          </p>
          <p className="text-sm text-gray-300">{prompt.asks[piece.step!]}</p>
        </div>
      )}

      {inParts &&
        parts.map((t, i) => (
          <div key={i} className="space-y-1.5">
            <label htmlFor={`part-${i}`} className="block text-sm font-medium text-gray-100">
              <span className="mr-2 text-xs font-normal text-gray-500 tabular-nums">
                {i + 1}/{PARTS}
              </span>
              {prompt.outline[i]}
              <span className="mt-1 block font-normal text-gray-300">{prompt.asks[i]}</span>
            </label>
            <textarea
              id={`part-${i}`}
              rows={2}
              value={t}
              maxLength={MAX_CHARS / PARTS - 2}
              disabled={checking}
              onChange={(e) => setPart(i, e.target.value)}
              placeholder="One or two sentences"
              {...plainTyping}
              className={`${fieldClass} field-sizing-content resize-none`}
            />
          </div>
        ))}

      <div className="space-y-1.5">
        {!inParts && <textarea
          aria-label="Your text"
          rows={small ? 3 : 9}
          value={piece.text}
          maxLength={MAX_CHARS}
          disabled={checking}
          onChange={(e) => onChange({ text: e.target.value })}
          placeholder={own ? 'Paste or write here' : small ? 'One or two sentences' : 'Write here'}
          {...plainTyping}
          className={`${fieldClass} field-sizing-content resize-none ${small ? 'min-h-24' : 'min-h-52'}`}
        />}
        <p className="text-xs text-gray-500 tabular-nums">
          {words} {words === 1 ? 'word' : 'words'}
          {words < MIN_WORDS && ` · write at least ${MIN_WORDS}`}
        </p>
        {!own && !reading && (
          <p className="text-xs text-gray-500">
            Don&apos;t know a word? Write it in Vietnamese inside [ ], like: My laptop is [bị kẹt]. The check gives you the English word.
          </p>
        )}
      </div>

      {found.length > 0 && <Notice>Remove {found.join(', ')} first. Until then this text stays on this device.</Notice>}
      <Notice>{error}</Notice>

      {small || checking ? (
        <Button size="lg" className="w-full" disabled={checking || found.length > 0 || words < MIN_WORDS} onClick={onCheck}>
          {checking ? <span className="breathe">Checking…</span> : 'Check it'}
        </Button>
      ) : inParts && parts.length < PARTS ? (
        <Button size="lg" className="w-full" disabled={!parts.at(-1)?.trim()} onClick={() => onChange({ parts: [...parts, ''] })}>
          Next part
        </Button>
      ) : reading ? (
        <section aria-label="Before the check" className="space-y-3 rounded-xl border border-gray-800 p-4">
          <p className="text-sm font-medium text-gray-100">Read it once more, slowly. Fix what you see.</p>
          {goals.length > 0 && (
            <ul className="space-y-1">
              {goals.map((g, i) => (
                <li key={g}>
                  <label className="flex items-start gap-2.5 py-1 text-sm text-gray-300">
                    <input
                      type="checkbox"
                      checked={met.includes(i)}
                      onChange={() => setMet(met.includes(i) ? met.filter((x) => x !== i) : [...met, i])}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-gray-100"
                    />
                    {g}
                  </label>
                </li>
              ))}
            </ul>
          )}
          <SmellNotes text={piece.text} casual={piece.channel === 'slack'} />
          <Button size="lg" className="w-full" disabled={found.length > 0 || words < MIN_WORDS} onClick={onCheck}>
            Check it
          </Button>
        </section>
      ) : (
        <Button size="lg" className="w-full" disabled={found.length > 0 || words < MIN_WORDS} onClick={() => setReading(true)}>
          I am done writing
        </Button>
      )}
    </div>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-0.5 pl-4 text-gray-400 marker:text-gray-600">
      {items.map((x) => (
        <li key={x}>{x}</li>
      ))}
    </ul>
  );
}
