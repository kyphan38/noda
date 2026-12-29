import { useEffect, type MutableRefObject, type RefObject } from 'react';
import type { AppMode, LoopMode, RepeatCount, Sentence } from '@/types';
import { REPEAT_PAUSE_MS, SEEK_SETTLE_TOLERANCE_S, SEEK_GUARD_TIMEOUT_MS } from '@/constants';
import { shouldRepeatSentenceAtEnd } from '@/lib/repeat-count';
import { settleTimeTowardTarget } from '@/lib/seekSettle';
import { playRangeStore, setPlaybackStop, setRangePlayer } from '@/lib/lesson-session';
import { linePauseMs } from '@/lib/line-pause';
import { practiceWayStore } from '@/lib/practice-way';

type RefBool = MutableRefObject<boolean>;
type RefMode = MutableRefObject<AppMode>;
type RefCompleted = MutableRefObject<Record<number, boolean>>;
type RefReplayOnce = MutableRefObject<{ sentenceId: number; end: number } | null>;

export function useLessonPlaybackLoop(
  isPlaying: boolean,
  transcript: Sentence[],
  /** Every frame; `force` when page state must follow now (see useMediaPlayer.reportPlaybackTime). */
  reportPlaybackTime: (t: number, force: boolean) => void,
  audioRef: RefObject<HTMLMediaElement | null>,
  loopTimeoutRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>,
  isLoopDelayingRef: RefBool,
  loopModeRef: MutableRefObject<LoopMode>,
  appModeRef: RefMode,
  completedSentencesRef: RefCompleted,
  activeSentenceRef: MutableRefObject<Sentence | null>,
  replayOnceRef: RefReplayOnce,
  repeatCountRef: MutableRefObject<RepeatCount>,
  sentencePlayCountRef: MutableRefObject<number>,
  userSeekTargetRef: MutableRefObject<number | null>
) {
  // Paragraph dictation and the speaking check play a stretch of several sentences in one go.
  useEffect(() => {
    setRangePlayer((start, end) => {
      const media = audioRef.current;
      if (!media) return;
      if (loopTimeoutRef.current) clearTimeout(loopTimeoutRef.current);
      isLoopDelayingRef.current = false;
      replayOnceRef.current = null;
      userSeekTargetRef.current = null;
      playRangeStore.set({ start, end });
      media.currentTime = start;
      media.play().catch(() => {});
    });
    setPlaybackStop((to) => {
      // A line waiting to repeat has the media paused already: its timer must go too.
      if (loopTimeoutRef.current) clearTimeout(loopTimeoutRef.current);
      isLoopDelayingRef.current = false;
      replayOnceRef.current = null;
      userSeekTargetRef.current = null;
      playRangeStore.set(null);
      const media = audioRef.current;
      if (!media) return;
      media.pause();
      if (to !== undefined && Math.abs(media.currentTime - to) > 0.5) {
        media.currentTime = to;
        reportPlaybackTime(to, true);
      }
    });
    return () => {
      setRangePlayer(null);
      setPlaybackStop(null);
    };
  }, [audioRef, loopTimeoutRef, isLoopDelayingRef, replayOnceRef, userSeekTargetRef, reportPlaybackTime]);

  useEffect(() => {
    let animationFrameId: number;
    let lastActiveSentenceId: number | null = null;
    let lastSetTime: number | null = null;
    let seekGuardStartedAt: number | null = null;

    const updateProgress = () => {
      if (audioRef.current) {
        if (audioRef.current.seeking) {
          animationFrameId = requestAnimationFrame(updateProgress);
          return;
        }

        const rawTime = audioRef.current.currentTime;
        let time = rawTime;

        // A user-initiated seek (click / Enter / Control replay in dictation) sets
        // `userSeekTargetRef` to the sentence we're jumping to. On some setups -
        // notably network-streamed media (Firebase Storage) rather than a local blob -
        // `currentTime`/`seeking` can lag a few animation frames behind the seek
        // assignment, so `time` here can still reflect the PRE-seek position for a
        // moment. Trusting that stale value would resolve `currentSentence` to the
        // sentence we just left, and the UI would flash back to it before snapping
        // forward once the seek actually lands. Skip processing this frame entirely
        // (without touching any state) until `time` catches up, bounded by a timeout
        // so a failed/cancelled seek can't wedge the loop forever.
        if (userSeekTargetRef.current !== null) {
          const seekTargetSentence = transcript.find((s) => s.id === userSeekTargetRef.current);
          if (seekTargetSentence && time < seekTargetSentence.start - SEEK_SETTLE_TOLERANCE_S) {
            if (seekGuardStartedAt === null) {
              seekGuardStartedAt = performance.now();
            }
            if (performance.now() - seekGuardStartedAt < SEEK_GUARD_TIMEOUT_MS) {
              animationFrameId = requestAnimationFrame(updateProgress);
              return;
            }
          } else if (seekGuardStartedAt !== null) {
            seekGuardStartedAt = null;
          }
        }

        // A stretch for paragraph dictation: no per-sentence stops, just the end.
        let range = playRangeStore.get();
        // Moved somewhere else (a click, another tab): back to the normal rules.
        if (range && (time < range.start - 0.5 || time > range.end + 0.5)) {
          playRangeStore.set(null);
          range = null;
        }
        if (range) {
          if (time >= range.end - 0.03) {
            audioRef.current.pause();
            playRangeStore.set(null);
          }
          reportPlaybackTime(time, audioRef.current.paused);
          animationFrameId = requestAnimationFrame(updateProgress);
          return;
        }

        // Sticky target: right after a deliberate seek (click / Enter / Control replay,
        // any mode), a landing slightly BEFORE the target's start must not resolve to
        // the previous sentence. See settleTimeTowardTarget.
        time = settleTimeTowardTarget(transcript, time, userSeekTargetRef.current);
        if (replayOnceRef.current) {
          time = settleTimeTowardTarget(transcript, time, replayOnceRef.current.sentenceId);
        }

        const prevActiveSentenceId = lastActiveSentenceId;
        const currentSentence = transcript.find((s) => time >= s.start && time < s.end);
        activeSentenceRef.current = currentSentence ?? null;
        lastActiveSentenceId = currentSentence?.id ?? null;

        if (currentSentence?.id !== prevActiveSentenceId) {
        }

        // Reset play count when active sentence changes
        if (currentSentence && prevActiveSentenceId !== null && currentSentence.id !== prevActiveSentenceId) {
          sentencePlayCountRef.current = 0;
        }

        // Clear user seek target only once raw media time actually enters the target
        // sentence. Clearing on the settled (clamped) time would drop protection one
        // frame too early when a keyframe seek lands slightly before target.start,
        // causing Shadowing (which has no replayOnceRef) to flip back to the previous
        // sentence and pause at its end.
        if (
          currentSentence &&
          userSeekTargetRef.current === currentSentence.id &&
          rawTime >= currentSentence.start
        ) {
          userSeekTargetRef.current = null;
        }

        if (
          appModeRef.current === 'dictation' &&
          !replayOnceRef.current &&
          prevActiveSentenceId !== null &&
          currentSentence !== undefined &&
          currentSentence.id !== prevActiveSentenceId
        ) {
          const prevSent = transcript.find((s) => s.id === prevActiveSentenceId);
          if (prevSent) {
            audioRef.current.pause();
            time = prevSent.end - 0.05;
            audioRef.current.currentTime = time;
            activeSentenceRef.current = prevSent;
            lastActiveSentenceId = prevSent.id;
          }
        } else if (
          appModeRef.current === 'dictation' &&
          replayOnceRef.current &&
          time >= replayOnceRef.current.end - 0.03
        ) {
          const rpShouldRepeat = shouldRepeatSentenceAtEnd(
            repeatCountRef.current,
            sentencePlayCountRef.current
          );

          if (rpShouldRepeat && !isLoopDelayingRef.current) {
            isLoopDelayingRef.current = true;
            audioRef.current.pause();
            const seekTo = activeSentenceRef.current?.start ?? 0;
            loopTimeoutRef.current = setTimeout(() => {
              sentencePlayCountRef.current += 1;
              if (audioRef.current) {
                audioRef.current.currentTime = seekTo;
                audioRef.current.play().catch(() => {});
              }
              isLoopDelayingRef.current = false;
            }, REPEAT_PAUSE_MS);
          } else {
            audioRef.current.pause();
            time = replayOnceRef.current.end - 0.05;
            audioRef.current.currentTime = time;
            replayOnceRef.current = null;
            sentencePlayCountRef.current = 0;
          }
        } else if (activeSentenceRef.current) {
          if (time >= activeSentenceRef.current.end - 0.03) {
            const shouldRepeat = shouldRepeatSentenceAtEnd(
              repeatCountRef.current,
              sentencePlayCountRef.current
            );

            if (loopModeRef.current === 'one' && userSeekTargetRef.current === null) {
              if (!isLoopDelayingRef.current) {
                isLoopDelayingRef.current = true;
                audioRef.current.pause();
                loopTimeoutRef.current = setTimeout(() => {
                  if (audioRef.current && loopModeRef.current === 'one' && activeSentenceRef.current) {
                    audioRef.current.currentTime = activeSentenceRef.current.start;
                    audioRef.current.play().catch(() => {});
                  }
                  isLoopDelayingRef.current = false;
                }, REPEAT_PAUSE_MS);
              }
            } else if (shouldRepeat && userSeekTargetRef.current === null) {
              if (!isLoopDelayingRef.current) {
                isLoopDelayingRef.current = true;
                audioRef.current.pause();
                loopTimeoutRef.current = setTimeout(() => {
                  sentencePlayCountRef.current += 1;
                  if (audioRef.current && activeSentenceRef.current) {
                    audioRef.current.currentTime = activeSentenceRef.current.start;
                    audioRef.current.play().catch(() => {});
                  }
                  isLoopDelayingRef.current = false;
                }, REPEAT_PAUSE_MS);
              }
            } else if (appModeRef.current === 'dictation') {
              if (replayOnceRef.current && replayOnceRef.current.sentenceId !== activeSentenceRef.current.id) {
                // skip
              } else {
                audioRef.current.pause();
                time = activeSentenceRef.current.end - 0.03;
                audioRef.current.currentTime = time;
                sentencePlayCountRef.current = 0;
              }
            } else if (practiceWayStore.get(appModeRef.current) === 'lines') {
              // Line by line: stop here. Next (Enter) goes on, Again (Control) replays.
              audioRef.current.pause();
              time = activeSentenceRef.current.end - 0.03;
              audioRef.current.currentTime = time;
              sentencePlayCountRef.current = 0;
            } else if (practiceWayStore.get(appModeRef.current) === 'pauses' && !isLoopDelayingRef.current) {
              // With pauses: silence to say the line, then go on by itself.
              isLoopDelayingRef.current = true;
              audioRef.current.pause();
              const done = activeSentenceRef.current;
              const next = transcript[transcript.findIndex((s) => s.id === done.id) + 1];
              loopTimeoutRef.current = setTimeout(() => {
                if (audioRef.current) {
                  // To the next line itself: a jump that lands a little early must not play this end again.
                  if (next) {
                    activeSentenceRef.current = next;
                    userSeekTargetRef.current = next.id;
                  }
                  audioRef.current.currentTime = next ? next.start : done.end + 0.02;
                  audioRef.current.play().catch(() => {});
                }
                isLoopDelayingRef.current = false;
              }, linePauseMs(done));
              sentencePlayCountRef.current = 0;
            } else {
              sentencePlayCountRef.current = 0;
            }
          }
        } else if (appModeRef.current === 'dictation' && !audioRef.current.paused) {
          const next = transcript.find((s) => s.start > time);
          audioRef.current.pause();
          if (next) {
            time = next.start;
            replayOnceRef.current = { sentenceId: next.id, end: next.end };
          } else {
            time = (transcript.findLast((s) => time >= s.end)?.end ?? time) - 0.05;
          }
          audioRef.current.currentTime = time;
        }

        // Page state must follow at once when the active sentence changes (row
        // highlight, auto-scroll) or playback stopped here (final position).
        const force = lastActiveSentenceId !== prevActiveSentenceId || audioRef.current.paused;
        if (time !== lastSetTime || force) {
          lastSetTime = time;
          reportPlaybackTime(time, force);
        }
      }
      animationFrameId = requestAnimationFrame(updateProgress);
    };

    // The element this run plays. Switching tabs remounts the view with a new element
    // (at 0:00) before this cleanup runs, so the cleanup must not read audioRef.
    const playingMedia = isPlaying ? audioRef.current : null;
    if (isPlaying) {
      animationFrameId = requestAnimationFrame(updateProgress);
    }

    return () => {
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      // Playback stopped from outside the loop (play button, Space): leave page state on
      // the exact final position rather than the last throttled one. Only after a playing
      // run - while paused, page state holds deliberate seek targets that must stay.
      if (playingMedia && Number.isFinite(playingMedia.currentTime)) {
        reportPlaybackTime(playingMedia.currentTime, true);
      }
    };
  }, [
    isPlaying,
    transcript,
    reportPlaybackTime,
    loopTimeoutRef,
    isLoopDelayingRef,
    loopModeRef,
    appModeRef,
    completedSentencesRef,
    audioRef,
    activeSentenceRef,
    replayOnceRef,
    repeatCountRef,
    sentencePlayCountRef,
    userSeekTargetRef,
  ]);
}
