'use client';

import React from 'react';
import { DeleteLessonModal } from '@/components/DeleteLessonModal';
import { DeleteManyModal } from '@/components/DeleteManyModal';
import { CleanupModal } from '@/components/CleanupModal';
import { ToastLayer } from '@/components/ToastLayer';
import type { ToastAction } from '@/components/Toast';
import type { LessonItem, Sentence } from '@/types';

export interface AppToast {
  message: string;
  type: 'success' | 'error' | 'info';
  action?: ToastAction;
  durationMs?: number;
}

interface AppModalsProps {
  lessonToDelete: string | null;
  setLessonToDelete: (id: string | null) => void;
  trashDeleteIds: string[] | null;
  setTrashDeleteIds: (ids: string[] | null) => void;
  showCleanupModal: boolean;
  setShowCleanupModal: (open: boolean) => void;
  selectedItem: { id: string; type: 'lesson'; data: LessonItem } | null;
  transcript: Sentence[];
  toast: AppToast | null;
  dismissToast: () => void;
  setToast: React.Dispatch<React.SetStateAction<AppToast | null>>;
  handleDeletePermanently: (id: string) => Promise<void>;
  handleNewLessonWrapper: () => void;
  handleTrashItem: (id: string) => Promise<void>;
}

/** Delete confirmations, lesson completion cleanup modal, and toast layer. */
export function AppModals({
  lessonToDelete,
  setLessonToDelete,
  trashDeleteIds,
  setTrashDeleteIds,
  showCleanupModal,
  setShowCleanupModal,
  selectedItem,
  transcript,
  toast,
  dismissToast,
  setToast,
  handleDeletePermanently,
  handleNewLessonWrapper,
  handleTrashItem,
}: AppModalsProps) {
  return (
    <>
      {lessonToDelete && (
        <DeleteLessonModal
          lessonId={lessonToDelete}
          onCancel={() => setLessonToDelete(null)}
          onConfirmDelete={async (id) => {
            try {
              await handleDeletePermanently(id);
              if (selectedItem?.id === id) handleNewLessonWrapper();
            } catch {
              setToast({
                message: 'Could not delete this lesson. Check your connection and try again.',
                type: 'error',
              });
              setLessonToDelete(null);
            }
          }}
        />
      )}

      {trashDeleteIds && trashDeleteIds.length > 0 && (
        <DeleteManyModal
          count={trashDeleteIds.length}
          onCancel={() => setTrashDeleteIds(null)}
          onConfirm={async () => {
            const ids = trashDeleteIds;
            const results = await Promise.allSettled(ids.map((id) => handleDeletePermanently(id)));
            const succeeded = results.filter((r) => r.status === 'fulfilled').length;
            const failed = results.length - succeeded;
            if (selectedItem && ids.includes(selectedItem.id)) handleNewLessonWrapper();
            setTrashDeleteIds(null);
            if (failed === 0) {
              setToast({ message: `Deleted ${succeeded} ${succeeded === 1 ? 'item' : 'items'}.`, type: 'success' });
            } else {
              setToast({ message: `Deleted ${succeeded} items; ${failed} failed.`, type: 'error' });
            }
          }}
        />
      )}

      <CleanupModal
        isOpen={showCleanupModal}
        onKeep={() => setShowCleanupModal(false)}
        lesson={selectedItem ? { id: selectedItem.id, name: selectedItem.data.name } : null}
        transcript={transcript}
        onMoveToTrash={async () => {
          const id = selectedItem?.id;
          setShowCleanupModal(false);
          if (id) await handleTrashItem(id);
        }}
      />

      <ToastLayer toast={toast} onClose={dismissToast} />
    </>
  );
}
