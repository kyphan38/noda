'use client';

import React, { useState } from 'react';
import { Check, FileText, Loader2 } from 'lucide-react';
import type { YoutubeGateError, YoutubeGateState } from '@/hooks/useYoutubeSubtitleGate';
import { Notice, noticeClass } from '@/components/ui/notice';

const YOUTUBE_GATE_MESSAGES: Record<YoutubeGateError, string> = {
  'no-uploaded-subs': 'No uploaded English subtitles for this video.',
  'not-found': 'Video not found or private.',
  'not-embeddable': 'This video can only play on YouTube.',
  live: 'Live videos are not supported.',
  'load-failed': 'Could not load the YouTube player.',
  'player-error': 'Could not check this video.',
};

interface NewLessonYoutubeLinkFieldProps {
  youtubeInput: string;
  youtubeMode: boolean;
  youtubeLinkInvalid: boolean;
  youtubeGate: YoutubeGateState;
  youtubeHostRef: React.RefObject<HTMLDivElement | null>;
  isSaving: boolean;
  onChange: (value: string) => void;
}

/** YouTube link input, subtitle check status, and the hidden off-screen gate player host. */
export function NewLessonYoutubeLinkField({
  youtubeInput,
  youtubeMode,
  youtubeLinkInvalid,
  youtubeGate,
  youtubeHostRef,
  isSaving,
  onChange,
}: NewLessonYoutubeLinkFieldProps) {
  return (
    <div>
      <label htmlFor="noda-youtube-link" className="block text-sm font-medium text-gray-400 mb-2">
        YouTube link
      </label>
      <input
        id="noda-youtube-link"
        type="url"
        inputMode="url"
        className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-3 text-base text-white focus:outline-none focus:border-gray-500"
        placeholder="https://youtu.be/…"
        value={youtubeInput}
        onChange={(e) => onChange(e.target.value)}
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        disabled={isSaving}
      />
      {youtubeMode && (
        <p className="mt-2 flex min-w-0 items-center gap-1.5 text-sm" aria-live="polite">
          {youtubeLinkInvalid ? (
            <span className={noticeClass}>Not a YouTube video link.</span>
          ) : youtubeGate.status === 'ok' ? (
            <>
              <Check size={14} className="shrink-0 text-gray-300" aria-hidden />
              <span className="truncate text-gray-200" title={youtubeGate.title}>{youtubeGate.title}</span>
              <span className="shrink-0 text-xs text-gray-500">{youtubeGate.trackLang}</span>
            </>
          ) : youtubeGate.status === 'error' ? (
            <span className={noticeClass}>{YOUTUBE_GATE_MESSAGES[youtubeGate.reason]}</span>
          ) : (
            <>
              <Loader2 size={14} className="shrink-0 animate-spin text-gray-400" aria-hidden />
              <span className="text-gray-400">Checking subtitles…</span>
            </>
          )}
        </p>
      )}
      {/* The gate's player: muted, off screen, never seen. */}
      <div
        ref={youtubeHostRef}
        aria-hidden
        className="pointer-events-none fixed left-[-10000px] top-0 h-[200px] w-[200px] opacity-0"
      />
    </div>
  );
}

interface NewLessonYoutubeSrtDropzoneProps {
  youtubeSrt: { file: File; text: string } | null;
  youtubeSrtCheck: { error: string | null; count: number } | null;
  isSaving: boolean;
  onSelectSrt: (file: File) => void;
}

export function NewLessonYoutubeSrtDropzone({
  youtubeSrt,
  youtubeSrtCheck,
  isSaving,
  onSelectSrt,
}: NewLessonYoutubeSrtDropzoneProps) {
  const [dragging, setDragging] = useState(false);

  return (
    <div
      onDragEnter={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) onSelectSrt(file);
      }}
      className={`flex items-center gap-3 p-3 bg-gray-900/50 rounded-lg relative transition-colors border-2 border-dashed border-gray-700 ${dragging ? 'ring-1 ring-gray-500 bg-gray-800/60' : ''}`}
    >
      <FileText size={20} className="text-gray-400 shrink-0" />
      <div className="flex-1 text-left min-w-0">
        <p className="text-sm font-medium text-gray-300">+ Add transcript (.srt)</p>
        {youtubeSrt && youtubeSrtCheck ? (
          youtubeSrtCheck.error ? (
            <Notice className="mt-1">{youtubeSrtCheck.error}</Notice>
          ) : (
            <p className="text-xs text-gray-300 mt-1 inline-flex max-w-full items-center gap-1">
              <Check size={12} className="shrink-0" aria-hidden />
              <span className="truncate">{youtubeSrt.file.name}</span>
              <span className="shrink-0 text-gray-500">· {youtubeSrtCheck.count} sentences</span>
            </p>
          )
        ) : (
          <p className="text-xs text-gray-500 mt-0.5">Drop file here or click</p>
        )}
      </div>
      <input
        type="file"
        accept=".srt"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onSelectSrt(file);
          e.target.value = '';
        }}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        disabled={isSaving}
      />
    </div>
  );
}
