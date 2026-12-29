// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SPEAKING_MAX_RECORDING_MS } from '@/constants';
import { useVoiceRecorder } from './useVoiceRecorder';

class FakeRecorder {
  static isTypeSupported = () => true;
  state: 'inactive' | 'recording' = 'inactive';
  mimeType = 'audio/webm';
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: (() => void) | null = null;
  static last: FakeRecorder;
  constructor() {
    FakeRecorder.last = this;
  }
  start() {
    this.state = 'recording';
  }
  stop() {
    this.state = 'inactive';
    this.ondataavailable?.({ data: new Blob(['voice'], { type: 'audio/webm' }) });
    this.onstop?.();
  }
}

let resolveMic: (s: MediaStream) => void;
const trackStop = vi.fn();
const stream = { getTracks: () => [{ stop: trackStop }] } as unknown as MediaStream;

beforeEach(() => {
  vi.useFakeTimers();
  trackStop.mockClear();
  vi.stubGlobal('MediaRecorder', FakeRecorder);
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia: () => new Promise<MediaStream>((r) => (resolveMic = r)) },
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function started() {
  const hook = renderHook(() => useVoiceRecorder());
  let ok: Promise<boolean>;
  act(() => {
    ok = hook.result.current.start();
  });
  await act(async () => {
    resolveMic(stream);
    await ok;
  });
  return hook;
}

describe('useVoiceRecorder', () => {
  it('goes back to idle with a message when the recorder fails', async () => {
    const { result } = await started();
    act(() => {
      FakeRecorder.last.onerror?.();
      FakeRecorder.last.stop();
    });
    expect(result.current.status).toBe('idle');
    expect(result.current.limitReached).toBe(false);
    expect(result.current.error).toBe('Recording stopped, try again.');
  });

  it('keeps the take at the time limit until stop() sends it', async () => {
    const { result } = await started();
    expect(result.current.status).toBe('recording');

    act(() => vi.advanceTimersByTime(SPEAKING_MAX_RECORDING_MS));
    expect(result.current.limitReached).toBe(true);
    expect(result.current.status).toBe('recording');
    expect(trackStop).toHaveBeenCalled();

    let blob: Blob | null = null;
    await act(async () => {
      blob = await result.current.stop();
    });
    expect(blob).not.toBeNull();
    expect(result.current.status).toBe('idle');
    expect(result.current.limitReached).toBe(false);
  });

  it('drops the held take on cancel()', async () => {
    const { result } = await started();
    act(() => vi.advanceTimersByTime(SPEAKING_MAX_RECORDING_MS));
    act(() => result.current.cancel());
    let blob: Blob | null = new Blob(['x']);
    await act(async () => {
      blob = await result.current.stop();
    });
    expect(blob).toBeNull();
    expect(result.current.status).toBe('idle');
  });

  it('does not start recording when cancelled while asking for the mic', async () => {
    const { result } = renderHook(() => useVoiceRecorder());
    let ok: Promise<boolean>;
    act(() => {
      ok = result.current.start();
    });
    expect(result.current.status).toBe('starting');
    act(() => result.current.cancel());
    let started: boolean | undefined;
    await act(async () => {
      resolveMic(stream);
      started = await ok;
    });
    expect(started).toBe(false);
    expect(result.current.status).toBe('idle');
    expect(trackStop).toHaveBeenCalled();
  });

  it('uses a custom time limit', async () => {
    const hook = renderHook(() => useVoiceRecorder({ maxMs: 5000 }));
    let ok: Promise<boolean>;
    act(() => {
      ok = hook.result.current.start();
    });
    await act(async () => {
      resolveMic(stream);
      await ok;
    });
    act(() => vi.advanceTimersByTime(5000));
    expect(hook.result.current.limitReached).toBe(true);
  });

  it('returns the take on a normal stop', async () => {
    const { result } = await started();
    let blob: Blob | null = null;
    await act(async () => {
      blob = await result.current.stop();
    });
    expect(blob).not.toBeNull();
    expect(result.current.status).toBe('idle');
  });
});
