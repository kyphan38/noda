'use client';

import { useState } from 'react';
import { Volume2 } from 'lucide-react';

import { fixSegments } from '@/lib/talk/session';
import { speak } from '@/lib/talk/speak';
import { noLongDash } from '@/lib/talk/text';
import type { TalkTurn } from '@/lib/talk/types';
import { Tabs } from '@/components/ui/tabs';

export type VersionKey = 'correct' | 'natural' | 'levelUp';
export const VERSIONS: { key: VersionKey; label: string }[] = [
  { key: 'correct', label: 'Correct' },
  { key: 'natural', label: 'Natural' },
  { key: 'levelUp', label: 'Level up' },
];

/** What each version is, in one line. */
const SAY: Record<VersionKey, string> = {
  correct: 'Your own words, with the mistakes fixed.',
  natural: 'The same idea, the way people really say it.',
  levelUp: 'The same idea, with richer words.',
};

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9' ]+/g, '').replace(/\s+/g, ' ').trim();

type Props = {
  turn: TalkTurn;
  selfRepair: boolean;
  onChange: (patch: Partial<TalkTurn>) => void;
  /** Controlled from the talk (keys 1-3 on a computer); internal when missing. */
  level?: VersionKey;
  onLevel?: (v: VersionKey) => void;
  showKeys?: boolean;
};

/** Review of one answer, no boxes: your words with marks, three versions, the fixes folded. */
export function TalkReviewCard({ turn, selfRepair, onChange, level, onLevel, showKeys }: Props) {
  const fixes = turn.review.fixes;
  const dismissed = turn.dismissedFixes ?? [];
  const live = fixes.filter((_, i) => !dismissed.includes(i)).length;
  const [shown, setShown] = useState(!selfRepair || fixes.length === 0);
  const [own, setOwn] = useState<VersionKey>('natural');
  const [openFixes, setOpenFixes] = useState(false);
  const pick = (v: VersionKey) => (onLevel ? onLevel(v) : setOwn(v));
  // "Correct" says the same as you when nothing was wrong: not worth a tab.
  const versions = VERSIONS.filter((v) => v.key !== 'correct' || plain(turn.review.correct) !== plain(turn.transcript));
  const wanted = level ?? own;
  const showing = versions.some((v) => v.key === wanted) ? wanted : 'natural';

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-1 text-xs text-gray-500">You</p>
        <p className={shown ? 'text-sm leading-relaxed text-gray-400' : 'text-base leading-relaxed text-gray-100'}>
          {fixSegments(turn.transcript, fixes, dismissed).map((s, i) =>
            s.fix === undefined ? (
              <span key={i}>{s.text}</span>
            ) : (
              <mark key={i} className={`rounded-[3px] bg-gray-800 px-1 ${shown ? 'text-gray-200' : 'text-gray-100'}`}>
                {s.text}
              </mark>
            ),
          )}
        </p>
        {live === 0 && <p className="mt-1 text-xs text-gray-500">No mistakes ✓</p>}
        {!shown && (
          <p className="mt-2 text-sm text-gray-400">
            The marked parts have a mistake. Say them the right way first, then{' '}
            <button type="button" onClick={() => setShown(true)} className="font-medium text-gray-200 hover:text-white active:text-white">
              Show answer
            </button>
            .
          </p>
        )}
      </div>

      {shown && (
        <div className="space-y-3 border-t border-gray-800 pt-3">
          <div className="flex items-center gap-4">
            <Tabs
              small
              items={versions.map((v) => ({
                id: v.key,
                label: (
                  <>
                    {v.label}
                    {showKeys && <span className="ml-1 text-[10px] text-gray-600">{VERSIONS.indexOf(v) + 1}</span>}
                  </>
                ),
              }))}
              value={showing}
              onChange={pick}
            />
            <button type="button" aria-label="Play" onClick={() => speak(turn.review[showing])} className="ml-auto text-gray-500 hover:text-gray-100">
              <Volume2 className="h-4 w-4" />
            </button>
          </div>
          <p className="text-xs text-gray-500">{SAY[showing]}</p>
          <p className="text-lg leading-relaxed text-gray-100">{noLongDash(turn.review[showing])}</p>
          {onLevel && showing === 'natural' && <p className="text-xs text-gray-500">Now say it out loud: tap the mic below.</p>}
          {turn.review.structure && <p className="text-xs text-gray-400">Tip: {turn.review.structure}</p>}

          {fixes.length > 0 && (
            <div>
              <button type="button" onClick={() => setOpenFixes((v) => !v)} className="text-xs text-gray-400 hover:text-gray-100">
                {openFixes ? 'Hide' : 'Explain'} {fixes.length === 1 ? 'the mistake' : `the ${fixes.length} mistakes`}
              </button>
              {openFixes && (
                <ul className="mt-2 space-y-2">
                  {fixes.map((f, i) => (
                    <li key={i} className={`text-sm ${dismissed.includes(i) ? 'opacity-40' : ''}`}>
                      <span className="text-gray-500 line-through">{f.wrong}</span>
                      <span className="mx-1.5 text-gray-600">→</span>
                      <span className="text-gray-100">{f.right}</span>
                      {f.why && <span className="block text-xs text-gray-500">{f.why}</span>}
                      {!dismissed.includes(i) && (
                        <button type="button" onClick={() => onChange({ dismissedFixes: [...dismissed, i] })} className="text-[11px] text-gray-600 hover:text-gray-300">
                          I said it right
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
