'use client';

import React from 'react';
import { AudioLines, RotateCcw, X } from 'lucide-react';
import { SHADOWING_PREFETCH_COUNT } from '@/constants';
import { NOTE_LABEL, TONE_ARROW, isRenderableAnalysis, noteBadgeClass } from '@/lib/shadowingChunks';
import type { ShadowingChunk, ShadowingNote, ShadowingPatternAnalysis } from '@/types';
import type { ShadowingPatternStatus } from '@/hooks/useShadowingPatternAnalysis';

interface ShadowingPatternPanelProps {
  status: ShadowingPatternStatus;
  analysis: ShadowingPatternAnalysis | null;
  error: string | null;
  /** The sentence the panel is on - it follows playback, so say which one it is. */
  sentenceText: string;
  /** Paid analysis of this sentence: the "Analyze with AI" button and Retry. */
  onAnalyze: () => void;
  onClose: () => void;
  /** "Auto" toggle: analyze this sentence and the next ones without the button. */
  autoAnalyze: boolean;
  /** Auto-analyze gave up after failures in a row. */
  autoStopped: boolean;
  onAutoAnalyzeChange: (on: boolean) => void;
}

// One signal per meaning: CAPS (in `display`) marks the stressed syllable, so strong words
// get brightness only - bold would cover the whole word and make `CONflict` read as stressed
// on every syllable.
const LEVEL_CLASS = {
  strong: 'text-gray-100',
  normal: 'text-gray-300',
  weak: 'text-gray-500',
} as const;

/**
 * One thought group: the words with their stress marking, then the pitch arrow.
 * Groups flow inline rather than sitting on their own rows, so a long sentence still
 * reads as one sentence. The arrow plus a wider gap - not the line break - is what
 * marks a boundary, which is all a confident reader needs to know where the speaker
 * breathes.
 */
function Chunk({ chunk }: { chunk: ShadowingChunk }) {
  const arrow = TONE_ARROW[chunk.tone];
  return (
    <span>
      {chunk.tokens.map((token, i) => (
        <span key={i} className={LEVEL_CLASS[token.level]}>
          {i > 0 ? ' ' : ''}
          {/* Mark only the word, not the space before it. */}
          {token.linked ? (
            <span className="rounded-[3px] bg-foreground/10 px-0.5">{token.display}</span>
          ) : (
            token.display
          )}
        </span>
      ))}
      {/* Its own colour so the pitch movement can be scanned apart from the words; a weak
          (slight continuation) tone is just faded. */}
      <span
        className={`ml-1 text-[13px] text-sky-600 dark:text-sky-400 ${chunk.toneStrength === 'weak' ? 'opacity-50' : ''}`}
        aria-label={chunk.toneStrength === 'weak' ? `slight ${chunk.tone}` : chunk.tone}
      >
        {arrow}
      </span>
    </span>
  );
}

function NoteRow({ note }: { note: ShadowingNote }) {
  const hasExample = !!note.text;
  return (
    <div className="flex items-start gap-2">
      <span
        className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10px] whitespace-nowrap ${noteBadgeClass(
          note.type
        )}`}
      >
        {NOTE_LABEL[note.type] ?? note.type}
      </span>
      <div className="min-w-0 flex-1">
        {/* Emphasis goes on `sounds` - the form to imitate - not on the written words. */}
        {hasExample && (
          <div className="text-sm leading-snug text-gray-400">
            <span>{note.text}</span>
            {note.via && (
              <>
                <span className="text-gray-600"> → </span>
                <span className="text-gray-500">{note.via}</span>
              </>
            )}
            {note.sounds && <span className="text-gray-600"> → </span>}
            {note.sounds && <span className="font-medium text-gray-100">“{note.sounds}”</span>}
            {note.ipa && <span className="ml-1 font-mono text-[11px] text-gray-500">{note.ipa}</span>}
          </div>
        )}
        <div className="text-[13px] leading-snug text-gray-400">{note.why}</div>
      </div>
    </div>
  );
}

/**
 * Shadowing pattern explanation (v2 - one annotated line, no tabs).
 *
 * v1 split the same sentence across four tabs (stress / intonation / connected
 * speech / chunking), so reading it meant clicking three times and re-assembling
 * the sentence mentally. Stress, pitch and grouping are now one line: CAPS marks
 * the stressed syllable, dimmed words are the reduced ones, an arrow ends each
 * thought group. Only the things that genuinely differ from careful word-by-word
 * reading stay as prose, capped at `SHADOWING_MAX_NOTES` by the Cloud Function.
 *
 * The line is pinned (the notes scroll under it) because it is what the learner
 * looks at while speaking - it must not scroll away while they read a note.
 */
export function ShadowingPatternPanel({
  status,
  analysis,
  error,
  sentenceText,
  onAnalyze,
  onClose,
  autoAnalyze,
  autoStopped,
  onAutoAnalyzeChange,
}: ShadowingPatternPanelProps) {
  // Stop clicks inside the panel from bubbling to the sentence row's onSentenceClick.
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  // Last line of defence: the manager already rejects an unrenderable analysis, but the
  // panel must not be the thing that throws if one ever reaches it - a crash here takes
  // the whole lesson view down through the route error boundary.
  const renderable = analysis !== null && isRenderableAnalysis(analysis);

  const Header = (
    <div className="flex shrink-0 items-center gap-1 border-b border-gray-800 px-1 pb-1">
      {/* Same plain icon as the player's AI button that opens this panel. */}
      <div className="flex items-center gap-1.5 pl-1 pr-2 text-xs font-medium text-gray-300">
        <AudioLines className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="hidden sm:inline">Shadowing pattern</span>
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-1">
        <button
          type="button"
          role="switch"
          aria-checked={autoAnalyze}
          onClick={(e) => {
            e.stopPropagation();
            // When stopped after errors, a click starts it again instead of turning it off.
            onAutoAnalyzeChange(autoStopped ? true : !autoAnalyze);
          }}
          className="flex h-7 items-center gap-1.5 rounded-md px-1.5 text-xs text-gray-400 transition-colors hover:bg-gray-800 hover:text-gray-200"
          title={
            autoStopped
              ? 'Auto-analyze stopped after errors - click to try again'
              : `Analyze this sentence and the next ${SHADOWING_PREFETCH_COUNT} without asking (uses AI credits)`
          }
        >
          <span>{autoStopped ? 'Auto (stopped)' : 'Auto'}</span>
          {/* Small switch track; the knob moves right when on. */}
          <span
            className={`relative inline-block h-3.5 w-6 rounded-full transition-colors ${
              autoAnalyze ? (autoStopped ? 'bg-gray-500' : 'bg-gray-100') : 'bg-gray-700'
            }`}
            aria-hidden
          >
            <span
              className={`absolute top-0.5 h-2.5 w-2.5 rounded-full bg-gray-900 transition-[left] ${
                autoAnalyze ? 'left-3' : 'left-0.5'
              }`}
            />
          </span>
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="flex h-7 w-7 items-center justify-center rounded-md text-gray-500 transition-colors hover:bg-gray-800 hover:text-gray-300"
          title="Close"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );

  // Not analyzed yet (or still checking): show the plain sentence so it is clear which one
  // the panel is following.
  const sentenceLine = <p className="shrink-0 px-1 text-[15px] leading-relaxed text-gray-300">{sentenceText}</p>;

  if (status === 'checking') {
    return (
      <div onClick={stop} className="flex flex-col gap-2">
        {Header}
        {sentenceLine}
        <span className="mx-1 mb-2 inline-block h-2 w-2 animate-pulse rounded-full bg-gray-600" role="img" aria-label="Checking" />
      </div>
    );
  }

  if (status === 'idle') {
    return (
      <div onClick={stop} className="flex flex-col gap-2">
        {Header}
        {sentenceLine}
        <div className="flex items-center justify-between gap-3 border-t border-gray-800 px-1 pt-2 pb-1">
          <span className="text-[13px] text-gray-500">Not analyzed yet.</span>
          <button
            type="button"
            data-shadowing-analyze
            onClick={(e) => {
              e.stopPropagation();
              onAnalyze();
            }}
            className="shrink-0 rounded-md bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-900 transition-colors hover:bg-white"
          >
            Analyze with AI
          </button>
        </div>
      </div>
    );
  }

  if (status === 'loading') {
    return (
      <div onClick={stop} className="flex flex-col gap-2">
        {Header}
        {sentenceLine}
        <div className="flex items-center gap-2 border-t border-gray-800 px-1 pt-2 pb-1 text-sm text-gray-400">
          <span className="inline-block h-2 w-2 shrink-0 animate-pulse rounded-full bg-current" aria-hidden />
          Analyzing the audio… (10-20s)
        </div>
      </div>
    );
  }

  if (status === 'ready' && !renderable) {
    return (
      <div onClick={stop} className="flex flex-col gap-2">
        {Header}
        <div className="px-2 pb-2 text-sm font-medium text-gray-100">Could not read the analysis result.</div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div onClick={stop} className="flex flex-col gap-2">
        {Header}
        <div className="flex items-center justify-between gap-3 px-2 pb-2 text-sm font-medium text-gray-100">
          <span>{error || 'Could not analyze this sentence.'}</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAnalyze();
            }}
            className="flex shrink-0 items-center gap-1 rounded-md border border-gray-600 px-2 py-1 text-xs font-medium text-gray-100 transition-colors hover:bg-gray-800"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (status === 'ready' && analysis && renderable) {
    return (
      // A key of its own, so the result mounts fresh when the answer arrives and fades in once.
      <div key="ready" onClick={stop} className="fade-in flex h-full min-h-0 flex-col gap-2">
        {Header}

        {/* Pinned: the line stays put while the notes below it scroll. */}
        <div className="shrink-0 px-1 text-[15px] leading-[1.9]">
          {analysis.chunks.map((chunk, i) => (
            <React.Fragment key={i}>
              {/* The arrow already ends each group; a wider gap is enough to separate them. */}
              {i > 0 && <span className="inline-block w-3" aria-hidden />}
              <Chunk chunk={chunk} />
            </React.Fragment>
          ))}
        </div>

        {analysis.notes.length > 0 && (
          // No scrollbar: the list is short. The bottom fade says "more below" instead, and the
          // extra bottom padding lets the last note scroll clear of the fade.
          <div className="scroll-none flex flex-1 flex-col gap-2.5 overflow-y-auto overflow-x-hidden overscroll-x-none border-t border-gray-800 px-1 pt-2.5 pb-5 [mask-image:linear-gradient(to_bottom,black_calc(100%-20px),transparent)]">
            {analysis.notes.map((note, i) => (
              <NoteRow key={i} note={note} />
            ))}
          </div>
        )}

        {/* A clean read is a real result, not an empty state - say so instead of showing nothing. */}
        {analysis.notes.length === 0 && (
          <div className="shrink-0 border-t border-gray-800 px-1 pt-2 text-[13px] text-gray-500">
            Said clearly. Nothing to note.
          </div>
        )}
      </div>
    );
  }

  return null;
}
