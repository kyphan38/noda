'use client';

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ModalShell } from '@/components/ModalShell';
import { Button } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { Row, RowList, RowNote, RowText } from '@/components/ui/row';
import { useKnownSounds } from '@/hooks/useKnownSounds';
import type { ResultsBox } from '@/hooks/useLessonResults';
import { listShadowingAnalysesFirestore } from '@/lib/db';
import { dictationResult, mainSounds, type MainSound } from '@/lib/lesson-results';
import { speakingOpenerStore } from '@/lib/lesson-session';
import type { Sentence } from '@/types';

interface LessonResultsProps {
  box: ResultsBox;
  lessonId: string;
  transcript: Sentence[];
  onGoToLine: (sentence: Sentence) => void;
  onClose: () => void;
}

/** The results of one tab of a lesson. It sits in ResultsModal, or in "Lesson complete" when both tabs are done. */
export function LessonResults({ box, lessonId, transcript, onGoToLine, onClose }: LessonResultsProps) {
  const goTo = (sentenceId: number) => {
    const sentence = transcript.find((s) => s.id === sentenceId);
    onClose();
    if (sentence) onGoToLine(sentence);
  };
  return box.mode === 'dictation' ? (
    <DictationResults run={box.run} transcript={transcript} goTo={goTo} />
  ) : (
    <ShadowingResults lessonId={lessonId} transcript={transcript} goTo={goTo} onClose={onClose} />
  );
}

function DictationResults({ run, transcript, goTo }: { run: ResultsBox['run']; transcript: Sentence[]; goTo: (id: number) => void }) {
  const { lines, clean, words } = useMemo(() => dictationResult(run, transcript), [run, transcript]);
  if (lines === 0) return <p className="text-sm text-gray-400">No results yet.</p>;
  return (
    <div className="space-y-5" data-dictation-results>
      <p className="text-sm text-gray-300 tabular-nums">
        {clean} of {lines} {lines === 1 ? 'line' : 'lines'} right first time
      </p>
      {words.length > 0 && (
        <section className="space-y-2">
          <Heading>Hear again</Heading>
          <RowList>
            {words.map((w) => (
              <li key={`${w.sentenceId}-${w.before}${w.letter}${w.after}`}>
                <Row onClick={() => goTo(w.sentenceId)}>
                  <RowText
                    name={
                      <>
                        {w.before}
                        {w.letter && <mark className="rounded-[3px] bg-gray-700 px-0.5 font-semibold text-gray-100">{w.letter}</mark>}
                        {w.after}
                      </>
                    }
                  />
                  <RowNote>
                    {w.hint ? 'hint · ' : ''}line {w.line}
                  </RowNote>
                </Row>
              </li>
            ))}
          </RowList>
        </section>
      )}
    </div>
  );
}

function ShadowingResults({ lessonId, transcript, goTo, onClose }: { lessonId: string; transcript: Sentence[]; goTo: (id: number) => void; onClose: () => void }) {
  const [analyzed, setAnalyzed] = useState<Parameters<typeof mainSounds>[0] | null>(null);
  const { known } = useKnownSounds();
  const sounds = useMemo<MainSound[] | null>(() => (analyzed?.length === 0 ? [] : analyzed && known && mainSounds(analyzed, transcript, known)), [analyzed, known, transcript]);
  const openSpeaking = useSyncExternalStore(speakingOpenerStore.subscribe, speakingOpenerStore.get, () => null);

  useEffect(() => {
    let alive = true;
    listShadowingAnalysesFirestore(lessonId)
      .then((docs) => {
        if (alive) setAnalyzed(docs.map((d) => ({ sentenceId: d.sentenceId, sourceText: d.sourceText, notes: d.analysis?.notes ?? [] })));
      })
      // Offline or signed out: the speaking check below is still useful.
      .catch(() => {
        if (alive) setAnalyzed([]);
      });
    return () => {
      alive = false;
    };
  }, [lessonId]);

  return (
    <div className="space-y-5" data-shadowing-results>
      {!!sounds?.length && (
        <section className="fade-in space-y-2">
          <Heading>Main sounds</Heading>
          <RowList>
            {sounds.map((s) => (
              <li key={`${s.sentenceId}-${s.text}-${s.sounds}`}>
                <Row onClick={() => goTo(s.sentenceId)}>
                  <RowText name={`${s.text} → ${s.sounds}`} />
                  <RowNote>line {s.line}</RowNote>
                </Row>
              </li>
            ))}
          </RowList>
        </section>
      )}
      {openSpeaking && (
        <Button
          type="button"
          variant="secondary"
          className="h-auto w-full justify-center rounded-xl py-3 text-base font-medium"
          onClick={() => {
            onClose();
            openSpeaking();
          }}
        >
          Speaking check
        </Button>
      )}
      {!openSpeaking && sounds?.length === 0 && <p className="text-sm text-gray-400">No results yet.</p>}
    </div>
  );
}

/** Results on their own: one tab is done, or they were opened from More. */
export function ResultsModal({ mode, onClose, children }: { mode: ResultsBox['mode']; onClose: () => void; children: React.ReactNode }) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  // Focus goes to the title, not to Close: many press Enter right after the last letter, and that must not close it.
  useEffect(() => titleRef.current?.focus({ preventScroll: true }), []);
  return (
    <ModalShell
      onClose={onClose}
      labelledBy="noda-results-title"
      backdropClassName="bg-black/80 z-[190] p-4 backdrop-blur-sm"
      panelClassName="bg-gray-900 border border-gray-800 rounded-xl p-6 max-w-sm w-full max-h-[85dvh] overflow-y-auto"
      portal
    >
      <h3 ref={titleRef} tabIndex={-1} id="noda-results-title" className="mb-4 text-xl font-bold text-white outline-none">
        {mode === 'dictation' ? 'Dictation results' : 'Shadowing results'}
      </h3>
      {children}
      <Button type="button" variant="default" className="mt-6 h-auto w-full justify-center rounded-xl py-3 text-base font-medium" onClick={onClose}>
        Close
      </Button>
    </ModalShell>
  );
}
