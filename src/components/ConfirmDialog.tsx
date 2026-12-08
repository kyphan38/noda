'use client';

import React, {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { Button } from '@/components/ui/button';
import { ModalShell } from '@/components/ModalShell';
import { createConfirmController, type ConfirmOptions } from '@/components/confirmController';

export type { ConfirmOptions };

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

export interface ConfirmDialogProps extends ConfirmOptions {
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  title,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  return (
    <ModalShell
      role="alertdialog"
      onClose={onCancel}
      labelledBy={titleId}
      backdropClassName="bg-black/80 z-[200] p-4 backdrop-blur-sm"
      panelClassName="bg-gray-900 border border-gray-800 rounded-xl p-6 max-w-sm w-full"
      portal
    >
      <h3 id={titleId} className="text-base font-medium text-white leading-snug mb-5">
        {title}
      </h3>
      <div className="flex justify-end gap-3">
        <Button ref={cancelRef} type="button" variant="secondary" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button type="button" variant={destructive ? 'danger' : 'default'} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </ModalShell>
  );
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [controller] = useState(createConfirmController);
  const active = useSyncExternalStore(controller.subscribe, controller.current, () => null);

  useEffect(() => () => controller.cancelAll(), [controller]);

  return (
    <ConfirmContext.Provider value={controller.ask}>
      {children}
      {active && (
        <ConfirmDialog
          key={active.id}
          title={active.title}
          confirmLabel={active.confirmLabel}
          cancelLabel={active.cancelLabel}
          destructive={active.destructive}
          onConfirm={() => controller.resolveCurrent(true)}
          onCancel={() => controller.resolveCurrent(false)}
        />
      )}
    </ConfirmContext.Provider>
  );
}

const fallbackConfirm: ConfirmFn = () => Promise.resolve(false);

export function useConfirm(): ConfirmFn {
  // Fallback lets isolated component tests mount without RootLayout's provider.
  return useContext(ConfirmContext) ?? fallbackConfirm;
}
