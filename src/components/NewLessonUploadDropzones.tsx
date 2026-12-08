'use client';

import React, { useState } from 'react';
import { Check, FileText, Music2 } from 'lucide-react';

interface NewLessonUploadDropzonesProps {
  mediaFile: File | null;
  mediaNameConflict: string | null;
  transcriptFile: File | null;
  isSaving: boolean;
  onApplyFiles: (files: File[]) => void;
  onApplyTranscript: (file: File) => void;
}

export function NewLessonUploadDropzones({
  mediaFile,
  mediaNameConflict,
  transcriptFile,
  isSaving,
  onApplyFiles,
  onApplyTranscript,
}: NewLessonUploadDropzonesProps) {
  const [mediaDrag, setMediaDrag] = useState(false);
  const [transcriptDrag, setTranscriptDrag] = useState(false);

  return (
    <div className="bg-gray-800/50 border-2 border-dashed border-gray-700 rounded-2xl p-6">
      <div
        onDragEnter={(e) => {
          e.preventDefault();
          setMediaDrag(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setMediaDrag(false);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setMediaDrag(false);
          onApplyFiles(Array.from(e.dataTransfer.files ?? []));
        }}
        className={`text-center pb-6 border-b border-gray-700 mb-4 relative rounded-xl transition-colors ${mediaDrag ? 'bg-gray-800/60 border border-dashed border-gray-500' : ''}`}
      >
        <div className="flex justify-center mb-3 text-gray-300">
          <Music2 size={40} />
        </div>
        <p className="text-lg font-medium text-white mb-1">Upload audio or video</p>
        <p className="text-sm text-gray-400 mb-2">MP3, WAV, M4A, MP4, WebM - click or drop here</p>
        <p className="text-xs text-gray-500 mb-4">
          Up to 200MB. Big video? Use audio-only (MP3).
        </p>
        <input
          type="file"
          multiple
          accept="audio/*,video/mp4,video/webm,.mp4,.webm,.srt"
          onChange={(e) => {
            onApplyFiles(Array.from(e.target.files ?? []));
            e.target.value = '';
          }}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          disabled={isSaving}
        />
        {mediaFile && !mediaNameConflict && (
          <p className="text-gray-200 font-medium relative z-10 pointer-events-none inline-flex max-w-full items-center gap-1.5">
            <Check size={16} className="shrink-0" aria-hidden /> <span className="truncate">{mediaFile.name}</span>
          </p>
        )}
      </div>

      <div
        onDragEnter={(e) => {
          e.preventDefault();
          setTranscriptDrag(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setTranscriptDrag(false);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setTranscriptDrag(false);
          const files = Array.from(e.dataTransfer.files ?? []);
          if (files.length > 1) onApplyFiles(files);
          else if (files[0]) onApplyTranscript(files[0]);
        }}
        className={`flex items-center gap-3 p-3 bg-gray-900/50 rounded-lg relative transition-colors ${transcriptDrag ? 'ring-1 ring-gray-500 bg-gray-800/60' : ''}`}
      >
        <FileText size={20} className="text-gray-400 shrink-0" />
        <div className="flex-1 text-left min-w-0">
          <p className="text-sm font-medium text-gray-300">+ Add transcript (.srt)</p>
          <p className="text-xs text-gray-500 mt-0.5">Drop file here or click</p>
          {transcriptFile && (
            <p className="text-xs text-gray-300 mt-1 inline-flex max-w-full items-center gap-1">
              <Check size={12} className="shrink-0" aria-hidden /> <span className="truncate">{transcriptFile.name}</span>
            </p>
          )}
        </div>
        <input
          type="file"
          accept=".srt"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onApplyTranscript(file);
          }}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          disabled={isSaving}
        />
      </div>
    </div>
  );
}
