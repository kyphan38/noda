'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ModalShell } from '@/components/ModalShell';
import { LessonTalkModal } from '@/components/LessonTalkModal';
import type { Sentence } from '@/types';

interface CleanupModalProps {
  isOpen: boolean;
  onKeep: () => void;
  /** Moves the lesson to the trash, where it can still be restored. */
  onMoveToTrash: () => void | Promise<void>;
  /** The finished lesson and its sentences, for Retell and Talk. */
  lesson?: { id: string; name: string } | null;
  transcript?: Sentence[];
  /** Results of the part just finished. */
  children?: React.ReactNode;
}

/** Shown once a lesson is finished in both dictation and shadowing. */
export function CleanupModal({ isOpen, onKeep, onMoveToTrash, lesson = null, transcript = [], children }: CleanupModalProps) {
  const [mounted, setMounted] = useState(false);
  const [retell, setRetell] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  // Not on Keep: Enter right after the last letter must not close the results unread.
  useEffect(() => {
    if (isOpen && mounted) titleRef.current?.focus({ preventScroll: true });
  }, [isOpen, mounted]);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!isOpen || !mounted) return null;
  // Retelling keeps the lesson, like Keep.
  if (retell && lesson)
    return (
      <LessonTalkModal
        lesson={lesson}
        transcript={transcript}
        onClose={() => {
          setRetell(false);
          onKeep();
        }}
      />
    );

  const content = (
    <ModalShell
      onClose={onKeep}
      labelledBy="noda-cleanup-title"
      backdropClassName="bg-black/80 z-[190] p-4 backdrop-blur-sm"
      panelClassName="bg-gray-900 border border-gray-800 rounded-xl p-6 max-w-sm w-full max-h-[85dvh] overflow-y-auto text-center"
      portal
    >
      <h3 ref={titleRef} tabIndex={-1} id="noda-cleanup-title" className="text-xl font-bold text-white mb-2 outline-none">
        Lesson complete!
      </h3>
      {children && <div className="mt-5 mb-6 text-left">{children}</div>}
      <p className="text-gray-400 mb-6 text-sm leading-relaxed">
        Keep it to review, or move it to trash.
      </p>
      <div className="flex flex-col gap-3">
        <Button
          type="button"
          variant="default"
          className="h-auto w-full justify-center rounded-xl py-3 text-base font-medium"
          onClick={onKeep}
        >
          Keep
        </Button>
        {lesson && transcript.length > 0 && (
          <Button
            type="button"
            variant="secondary"
            className="h-auto w-full justify-center rounded-xl py-3 text-base font-medium"
            onClick={() => setRetell(true)}
          >
            Speak about it
          </Button>
        )}
        <Button
          type="button"
          variant="secondary"
          className="h-auto w-full justify-center rounded-xl py-3 text-base font-medium"
          onClick={() => void onMoveToTrash()}
        >
          Move to trash
        </Button>
      </div>
    </ModalShell>
  );

  return content;
}
