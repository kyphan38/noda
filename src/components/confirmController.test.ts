import { describe, expect, it } from 'vitest';
import { createConfirmController } from './confirmController';

describe('createConfirmController', () => {
  it('resolves true when confirmed and false when cancelled', async () => {
    const ctrl = createConfirmController();
    expect(ctrl.current()).toBeNull();

    const p1 = ctrl.ask({ title: 'Delete item?', confirmLabel: 'Delete', destructive: true });
    expect(ctrl.current()?.title).toBe('Delete item?');
    ctrl.resolveCurrent(true);
    await expect(p1).resolves.toBe(true);
    expect(ctrl.current()).toBeNull();

    const p2 = ctrl.ask({ title: 'Make new?', confirmLabel: 'Make new' });
    ctrl.resolveCurrent(false);
    await expect(p2).resolves.toBe(false);
    expect(ctrl.current()).toBeNull();
  });

  it('queues concurrent requests in FIFO order', async () => {
    const ctrl = createConfirmController();
    const events: string[] = [];
    const unsubscribe = ctrl.subscribe(() => {
      events.push(ctrl.current()?.title ?? 'none');
    });

    const p1 = ctrl.ask({ title: 'First?', confirmLabel: 'Yes' });
    const p2 = ctrl.ask({ title: 'Second?', confirmLabel: 'Yes' });
    expect(ctrl.current()?.title).toBe('First?');

    ctrl.resolveCurrent(true);
    await expect(p1).resolves.toBe(true);
    expect(ctrl.current()?.title).toBe('Second?');

    ctrl.resolveCurrent(false);
    await expect(p2).resolves.toBe(false);
    expect(ctrl.current()).toBeNull();
    expect(events).toEqual(['First?', 'Second?', 'none']);

    unsubscribe();
  });

  it('resolves all pending requests as false on cancelAll', async () => {
    const ctrl = createConfirmController();
    const p1 = ctrl.ask({ title: 'One?', confirmLabel: 'Ok' });
    const p2 = ctrl.ask({ title: 'Two?', confirmLabel: 'Ok' });

    ctrl.cancelAll();
    await expect(Promise.all([p1, p2])).resolves.toEqual([false, false]);
    expect(ctrl.current()).toBeNull();

    // Resolving when empty is a safe no-op.
    ctrl.resolveCurrent(true);
    expect(ctrl.current()).toBeNull();
  });
});
