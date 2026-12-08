export interface ConfirmOptions {
  title: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
}

export interface PendingConfirm extends ConfirmOptions {
  id: number;
}

interface QueueEntry {
  request: PendingConfirm;
  resolve: (accepted: boolean) => void;
}

/**
 * Pure promise queue for ConfirmProvider so confirm() can be awaited from
 * event handlers and hooks without racing if two prompts fire back-to-back.
 */
export function createConfirmController() {
  let nextId = 1;
  const queue: QueueEntry[] = [];
  const listeners = new Set<() => void>();

  const emit = () => {
    for (const listener of listeners) listener();
  };

  const ask = (options: ConfirmOptions): Promise<boolean> =>
    new Promise<boolean>((resolve) => {
      queue.push({
        request: { ...options, id: nextId++ },
        resolve,
      });
      if (queue.length === 1) emit();
    });

  const resolveCurrent = (accepted: boolean) => {
    const head = queue.shift();
    if (!head) return;
    head.resolve(accepted);
    emit();
  };

  const cancelAll = () => {
    if (queue.length === 0) return;
    const pending = queue.splice(0, queue.length);
    for (const entry of pending) entry.resolve(false);
    emit();
  };

  const current = (): PendingConfirm | null => queue[0]?.request ?? null;

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  return { ask, resolveCurrent, cancelAll, current, subscribe };
}
