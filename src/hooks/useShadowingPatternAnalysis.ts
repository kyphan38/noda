import { isNetworkError } from '@/shared/errors/networkError';

/** `checking` = the free cache lookup is running; `idle` = no analysis yet (offer the button). */
export type ShadowingPatternStatus = 'idle' | 'checking' | 'loading' | 'ready' | 'error';

/**
 * Turn a caught error into the specific message the panel should show.
 * Order matters - the timeout code first (the network check also counts it), then
 * offline or a dropped request, then whatever message we got.
 */
export function resolveShadowingErrorMessage(e: unknown): string {
  const code = e && typeof e === 'object' && 'code' in e ? String((e as { code: unknown }).code) : '';
  const isBrowserOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (code === 'functions/deadline-exceeded') {
    return 'Analysis timed out, try again.';
  }
  // A dropped request shows up as 'functions/unavailable' or a bare 'functions/internal'
  // (e.g. iOS leaving the app mid-call): same message as being offline.
  if (isBrowserOffline || isNetworkError(e)) {
    return 'You are offline - analysis needs a connection.';
  }
  const message = e instanceof Error ? e.message : '';
  // An older function can return the raw ffmpeg error ("killed with signal SIGSEGV") -
  // translate it here even though the current function already wraps it.
  if (/ffmpeg|sigsegv|signal|killed|ffprobe/i.test(message)) {
    return 'Could not read this audio file, try another file.';
  }
  return e instanceof Error ? e.message : 'Could not analyze this sentence.';
}
