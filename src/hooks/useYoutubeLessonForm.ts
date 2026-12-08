import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isSrtFile } from '@/lib/lessonFiles';
import { parseTranscript } from '@/lib/utils';
import {
  checkSrtFitsVideo,
  lessonNameFromTitle,
  parseYoutubeVideoId,
  videoIdFromFileName,
} from '@/lib/youtube';
import {
  useYoutubeSubtitleGate,
  type YoutubeGateState,
} from '@/hooks/useYoutubeSubtitleGate';

/** Wait after typing or pasting before checking a link. */
const YOUTUBE_LINK_DEBOUNCE_MS = 400;

interface UseYoutubeLessonFormOptions {
  lessonName: string;
  setLessonName: React.Dispatch<React.SetStateAction<string>>;
  onClearPickedMedia: () => void;
}

export function useYoutubeLessonForm({
  lessonName,
  setLessonName,
  onClearPickedMedia,
}: UseYoutubeLessonFormOptions) {
  const [youtubeInput, setYoutubeInput] = useState('');
  /** The link as last checked after the debounce; `id` is null when it is not a video link. */
  const [youtubeLink, setYoutubeLink] = useState<{ input: string; id: string | null }>({ input: '', id: null });
  const [youtubeSrt, setYoutubeSrt] = useState<{ file: File; text: string } | null>(null);
  /** Name last filled from the video title, so a name the user typed is never replaced. */
  const autoNameRef = useRef('');

  const youtubeMode = youtubeInput.trim() !== '';
  const { hostRef: youtubeHostRef, state: youtubeGateRaw } = useYoutubeSubtitleGate(
    youtubeMode ? youtubeLink.id : null
  );
  /** True while the debounce runs: the last answer is for an older link. */
  const youtubeLinkPending = youtubeMode && youtubeLink.input !== youtubeInput;
  const youtubeGate = useMemo<YoutubeGateState>(
    () =>
      youtubeLinkPending || (youtubeGateRaw.status !== 'idle' && youtubeGateRaw.videoId !== youtubeLink.id)
        ? { status: 'checking', videoId: youtubeLink.id ?? '' }
        : youtubeGateRaw,
    [youtubeLinkPending, youtubeGateRaw, youtubeLink.id]
  );

  useEffect(() => {
    const t = setTimeout(
      () => setYoutubeLink({ input: youtubeInput, id: parseYoutubeVideoId(youtubeInput) }),
      YOUTUBE_LINK_DEBOUNCE_MS
    );
    return () => clearTimeout(t);
  }, [youtubeInput]);

  const youtubeTitle = youtubeGate.status === 'ok' ? youtubeGate.title : null;
  useEffect(() => {
    if (youtubeTitle === null) return;
    const auto = lessonNameFromTitle(youtubeTitle);
    // Read the ref now: the updater runs later, after the ref holds `auto`.
    const previousAuto = autoNameRef.current;
    setLessonName((prev) => (prev === '' || prev === previousAuto ? auto : prev));
    autoNameRef.current = auto;
  }, [youtubeTitle, setLessonName]);

  const youtubeLinkInvalid = youtubeMode && !youtubeLinkPending && youtubeLink.id === null;

  const youtubeSrtCheck = useMemo(() => {
    if (!youtubeSrt || youtubeGate.status !== 'ok') return null;
    const sentences = parseTranscript(youtubeSrt.text);
    const fileVideoId = videoIdFromFileName(youtubeSrt.file.name);
    const error =
      fileVideoId && fileVideoId !== youtubeGate.videoId
        ? 'This .srt is for another video.'
        : checkSrtFitsVideo(sentences, youtubeGate.durationSec);
    return { error, count: sentences.length };
  }, [youtubeSrt, youtubeGate]);

  const youtubeReady =
    youtubeGate.status === 'ok' && !!youtubeSrt && !!youtubeSrtCheck && !youtubeSrtCheck.error && !!lessonName.trim();

  const handleYoutubeInput = (value: string) => {
    setYoutubeInput(value);
    if (value.trim()) {
      // One source per lesson: a link replaces any picked media.
      onClearPickedMedia();
    } else if (lessonName === autoNameRef.current) {
      setLessonName('');
    }
  };

  const applyYoutubeSrt = useCallback((file: File) => {
    if (!isSrtFile(file)) return;
    void file.text().then((text) => setYoutubeSrt({ file, text }));
  }, []);

  return {
    youtubeInput,
    youtubeMode,
    youtubeHostRef,
    youtubeGate,
    youtubeLinkInvalid,
    youtubeSrt,
    youtubeSrtCheck,
    youtubeReady,
    handleYoutubeInput,
    applyYoutubeSrt,
  };
}
