import React, { useState, useCallback } from 'react';
import {
  MEDIA_WARN_BYTES,
  lessonNameFromFile,
  isSrtFile,
  mediaFileError,
  mediaTypeFromFile,
  pairLessonFiles,
} from '@/lib/lessonFiles';
import { isGenericLessonName, revalidateBatchRows } from '@/lib/lessonName';
import { isLessonNameTaken } from '@/lib/utils';
import { useNewLessonNameSuggest } from '@/hooks/useNewLessonNameSuggest';
import { useYoutubeLessonForm } from '@/hooks/useYoutubeLessonForm';
import { NewLessonBatchList, type BatchRow } from '@/components/NewLessonBatchList';
import { NewLessonMetaFields } from '@/components/NewLessonMetaFields';
import { NewLessonUploadDropzones } from '@/components/NewLessonUploadDropzones';
import {
  NewLessonYoutubeLinkField,
  NewLessonYoutubeSrtDropzone,
} from '@/components/NewLessonYoutubeSection';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ModalShell } from '@/components/ModalShell';
import { userMessage } from '@/shared/errors/networkError';

export interface LessonData {
  name: string;
  folderId: string | null;
  mediaFile: File;
  mediaType: 'audio' | 'video';
  transcriptFile: File | null;
}

export interface YoutubeLessonData {
  name: string;
  folderId: string | null;
  videoId: string;
  durationSec: number;
  transcriptFile: File;
}

interface NewLessonModalProps {
  onClose: () => void;
  /** `onUploadProgress` reports the media upload share, 0..1. */
  onSubmit: (data: LessonData, onUploadProgress: (fraction: number) => void) => void | Promise<void>;
  /** Several lessons from files dropped together; see useLessonCreateFlow.handleLessonsCreated. */
  onSubmitMany: (
    items: LessonData[],
    onUploadProgress: (index: number, fraction: number) => void,
    onItemDone: (index: number) => void
  ) => Promise<void>;
  /** Saves a YouTube lesson. Until it is passed, the YouTube form cannot submit. */
  onSubmitYoutube?: (data: YoutubeLessonData) => Promise<void>;
  getTakenAudioLessonNames: () => string[];
  folders?: Array<{ id: string; name: string }>;
  onNotify?: (message: string, type: 'success' | 'error' | 'info') => void;
}

export function NewLessonModal({
  onClose,
  onSubmit,
  onSubmitMany,
  onSubmitYoutube,
  getTakenAudioLessonNames,
  folders = [],
  onNotify,
}: NewLessonModalProps) {
  const [lessonName, setLessonName] = useState('');
  const [folderId, setFolderId] = useState<string | null>(null);

  const visibleFolders = folders; // caller should filter by kind; we filter by language below
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [transcriptFile, setTranscriptFile] = useState<File | null>(null);
  const [mediaNameConflict, setMediaNameConflict] = useState<string | null>(null);
  const [formUploadError, setFormUploadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  /** 0..100 while the media file uploads; null before the first progress event. */
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);
  /** Set when 2+ media files were dropped together: one row per lesson. */
  const [batch, setBatch] = useState<BatchRow[] | null>(null);
  /** .srt files in the drop with no media of the same name. */
  const [unmatchedTranscripts, setUnmatchedTranscripts] = useState<string[]>([]);
  /** Which batch item is uploading, for the button label. */
  const [batchProgress, setBatchProgress] = useState<{ index: number; total: number; percent: number } | null>(null);

  const clearPickedMedia = useCallback(() => {
    setMediaFile(null);
    setTranscriptFile(null);
    setMediaNameConflict(null);
  }, []);

  const nameSuggest = useNewLessonNameSuggest({ onNotify });

  const yt = useYoutubeLessonForm({
    lessonName,
    setLessonName,
    onClearPickedMedia: clearPickedMedia,
  });

  const activeTranscriptFile = yt.youtubeMode ? (yt.youtubeSrt?.file ?? null) : transcriptFile;

  const applySuggestedSingleName = useCallback(
    (name: string) => {
      setLessonName(name);
      const taken = getTakenAudioLessonNames();
      setMediaNameConflict(
        isLessonNameTaken(name, taken)
          ? `A lesson named "${name}" already exists. Use another name.`
          : null
      );
    },
    [getTakenAudioLessonNames]
  );

  const handleYoutubeChange = (value: string) => {
    setFormUploadError(null);
    yt.handleYoutubeInput(value);
  };

  const handleYoutubeSrtSelected = useCallback(
    (file: File) => {
      yt.applyYoutubeSrt(file);
      if (isSrtFile(file) && isGenericLessonName(lessonName) && !nameSuggest.hasUserEditedSingle()) {
        void nameSuggest.suggestSingle(file, lessonName, applySuggestedSingleName, { automatic: true });
      }
    },
    [applySuggestedSingleName, lessonName, nameSuggest, yt]
  );

  const applyMediaFile = useCallback(
    (file: File, pairedTranscript?: File | null) => {
      setFormUploadError(null);
      const error = mediaFileError(file);
      if (error) {
        setFormUploadError(error);
        return;
      }
      if (file.size >= MEDIA_WARN_BYTES) {
        onNotify?.(
          'Large files may feel sluggish when seeking. If that happens, try an audio-only export (e.g. MP3).',
          'info'
        );
      }

      const stem = lessonNameFromFile(file.name);
      const taken = getTakenAudioLessonNames();
      setMediaNameConflict(
        isLessonNameTaken(stem, taken)
          ? `A lesson named "${stem}" already exists. Rename it or use Suggest.`
          : null
      );
      setMediaFile(file);
      setLessonName(stem);
      nameSuggest.resetSingleEdited();

      const srt = pairedTranscript ?? transcriptFile;
      if (srt && isGenericLessonName(stem)) {
        void nameSuggest.suggestSingle(srt, stem, applySuggestedSingleName, { automatic: true });
      }
    },
    [applySuggestedSingleName, getTakenAudioLessonNames, nameSuggest, onNotify, transcriptFile]
  );

  const applyTranscriptFile = useCallback(
    (file: File) => {
      if (!isSrtFile(file)) return;
      setTranscriptFile(file);
      if (isGenericLessonName(lessonName) && !nameSuggest.hasUserEditedSingle()) {
        void nameSuggest.suggestSingle(file, lessonName, applySuggestedSingleName, { automatic: true });
      }
    },
    [applySuggestedSingleName, lessonName, nameSuggest]
  );

  /**
   * Files dropped or picked together. One media file (with or without its .srt)
   * fills the form as before; two or more become a list of lessons, each media
   * paired with the .srt of the same name.
   */
  const applyFiles = useCallback(
    (files: File[]) => {
      if (files.length === 0) return;
      if (files.length === 1) {
        if (files[0].name.toLowerCase().endsWith('.srt')) applyTranscriptFile(files[0]);
        else applyMediaFile(files[0]);
        return;
      }
      const { pairs, unmatchedTranscripts: unmatched } = pairLessonFiles(files);
      setFormUploadError(null);
      setUnmatchedTranscripts(unmatched.map((f) => f.name));
      if (pairs.length === 0) {
        setFormUploadError('No audio or video file in the drop.');
        return;
      }
      if (pairs.length === 1) {
        setBatch(null);
        nameSuggest.resetBatch();
        if (pairs[0].transcript) setTranscriptFile(pairs[0].transcript);
        applyMediaFile(pairs[0].media, pairs[0].transcript);
        return;
      }
      nameSuggest.resetBatch();
      const rows = revalidateBatchRows(
        pairs.map((pair) => ({ ...pair, error: null as string | null })),
        getTakenAudioLessonNames(),
        mediaFileError
      );
      setBatch(rows);
      clearPickedMedia();
      if (rows.some((r) => r.transcript && isGenericLessonName(r.name))) {
        void nameSuggest.suggestBatch(rows, { onlyGeneric: true, automatic: true }, (updates) => {
          setBatch((prev) =>
            prev
              ? revalidateBatchRows(
                  prev.map((r) => (updates.has(r.media.name) ? { ...r, name: updates.get(r.media.name)! } : r)),
                  getTakenAudioLessonNames(),
                  mediaFileError
                )
              : prev
          );
        });
      }
    },
    [applyMediaFile, applyTranscriptFile, clearPickedMedia, getTakenAudioLessonNames, nameSuggest]
  );

  const clearBatch = () => {
    nameSuggest.resetBatch();
    setBatch(null);
    setUnmatchedTranscripts([]);
    setFormUploadError(null);
  };

  const handleRenameBatchRow = useCallback(
    (mediaName: string, nextName: string) => {
      nameSuggest.markBatchRowEdited(mediaName);
      setBatch((prev) =>
        prev
          ? revalidateBatchRows(
              prev.map((r) => (r.media.name === mediaName ? { ...r, name: nextName } : r)),
              getTakenAudioLessonNames(),
              mediaFileError
            )
          : prev
      );
    },
    [getTakenAudioLessonNames, nameSuggest]
  );

  const handleSuggestBatchNames = useCallback(() => {
    if (!batch) return;
    void nameSuggest.suggestBatch(batch, { onlyGeneric: false, automatic: false }, (updates) => {
      setBatch((prev) =>
        prev
          ? revalidateBatchRows(
              prev.map((r) => (updates.has(r.media.name) ? { ...r, name: updates.get(r.media.name)! } : r)),
              getTakenAudioLessonNames(),
              mediaFileError
            )
          : prev
      );
    });
  }, [batch, getTakenAudioLessonNames, nameSuggest]);

  const batchReady = batch?.filter((r) => !r.error) ?? [];

  const handleSubmitBatch = async () => {
    if (!batch || batchReady.length === 0 || isSaving) return;
    const rows = batchReady;
    setIsSaving(true);
    setFormUploadError(null);
    const done = new Set<BatchRow>();
    try {
      await onSubmitMany(
        rows.map((r) => ({
          name: r.name,
          folderId,
          mediaFile: r.media,
          mediaType: mediaTypeFromFile(r.media),
          transcriptFile: r.transcript,
        })),
        (index, fraction) => setBatchProgress({ index, total: rows.length, percent: Math.round(fraction * 100) }),
        (index) => done.add(rows[index])
      );
    } catch (error) {
      // Keep only what is not created yet, so Create again does not duplicate lessons.
      setBatch((list) => list?.filter((r) => !done.has(r)) ?? null);
      setFormUploadError(userMessage(error, 'Could not create the lessons.'));
    } finally {
      setIsSaving(false);
      setBatchProgress(null);
    }
  };

  const handleSubmitYoutube = async () => {
    if (!onSubmitYoutube || !yt.youtubeReady || yt.youtubeGate.status !== 'ok' || !yt.youtubeSrt || isSaving) return;
    setIsSaving(true);
    setFormUploadError(null);
    try {
      await onSubmitYoutube({
        name: lessonName,
        folderId,
        videoId: yt.youtubeGate.videoId,
        durationSec: yt.youtubeGate.durationSec,
        transcriptFile: yt.youtubeSrt.file,
      });
    } catch (error) {
      setFormUploadError(userMessage(error, 'Could not create the lesson.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = async () => {
    if (!mediaFile || !lessonName || isSaving) return;
    setIsSaving(true);
    setFormUploadError(null);
    setUploadPercent(null);
    try {
      await Promise.resolve(
        onSubmit({
          name: lessonName,
          folderId,
          mediaFile,
          mediaType: mediaTypeFromFile(mediaFile),
          transcriptFile,
        }, (fraction) => setUploadPercent(Math.round(fraction * 100)))
      );
    } catch (error) {
      // Keep the modal and everything picked so far; show why it failed.
      setFormUploadError(userMessage(error, 'Could not create the lesson.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ModalShell
      // Closing mid-upload would drop the upload; wait until it is saved.
      onClose={() => !isSaving && onClose()}
      labelledBy="noda-new-lesson-title"
      backdropClassName="bg-black/80 backdrop-blur-sm z-50 p-4"
      panelClassName="relative bg-gray-800 rounded-xl p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto overflow-x-hidden overscroll-x-none border border-gray-700/80"
      closeOnBackdrop={false}
    >
      <div className="flex justify-between items-center mb-6">
        <h2 id="noda-new-lesson-title" className="text-2xl font-bold text-white">
          New lesson
        </h2>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-gray-400 hover:text-white"
          onClick={onClose}
          disabled={isSaving}
        >
          Close
        </Button>
      </div>

      {formUploadError ? (
        <Alert variant="destructive" className="mb-4">
          <AlertTitle>Cannot add this lesson</AlertTitle>
          <AlertDescription>{formUploadError}</AlertDescription>
        </Alert>
      ) : null}
      {mediaNameConflict ? (
        <Alert variant="warning" className="mb-4">
          <AlertTitle>Name already in use</AlertTitle>
          <AlertDescription>{mediaNameConflict}</AlertDescription>
        </Alert>
      ) : null}

      <div className={`space-y-6 ${isSaving ? 'pointer-events-none opacity-70' : ''}`}>
        <NewLessonMetaFields
          showName={!batch}
          lessonName={lessonName}
          onLessonNameChange={(value) => {
            nameSuggest.markSingleEdited();
            setLessonName(value);
            setMediaNameConflict(null);
            setFormUploadError(null);
          }}
          folderId={folderId}
          onFolderIdChange={setFolderId}
          folders={visibleFolders}
          canSuggest={!!activeTranscriptFile}
          isSuggesting={nameSuggest.isSuggestingSingle}
          onSuggest={() => {
            if (!activeTranscriptFile) return;
            void nameSuggest.suggestSingle(activeTranscriptFile, lessonName, applySuggestedSingleName);
          }}
          isSaving={isSaving}
        />

        {!batch && (
          <NewLessonYoutubeLinkField
            youtubeInput={yt.youtubeInput}
            youtubeMode={yt.youtubeMode}
            youtubeLinkInvalid={yt.youtubeLinkInvalid}
            youtubeGate={yt.youtubeGate}
            youtubeHostRef={yt.youtubeHostRef}
            isSaving={isSaving}
            onChange={handleYoutubeChange}
          />
        )}

        {yt.youtubeMode ? (
          yt.youtubeGate.status === 'ok' && (
            <NewLessonYoutubeSrtDropzone
              youtubeSrt={yt.youtubeSrt}
              youtubeSrtCheck={yt.youtubeSrtCheck}
              isSaving={isSaving}
              onSelectSrt={handleYoutubeSrtSelected}
            />
          )
        ) : batch ? (
          <NewLessonBatchList
            batch={batch}
            readyCount={batchReady.length}
            unmatchedTranscripts={unmatchedTranscripts}
            isSaving={isSaving}
            suggestingIds={nameSuggest.suggestingIds}
            canSuggest={batch.some((r) => r.transcript !== null)}
            isSuggesting={nameSuggest.isSuggestingBatch}
            onSuggestNames={handleSuggestBatchNames}
            onRenameRow={handleRenameBatchRow}
            onClear={clearBatch}
          />
        ) : (
          <NewLessonUploadDropzones
            mediaFile={mediaFile}
            mediaNameConflict={mediaNameConflict}
            transcriptFile={transcriptFile}
            isSaving={isSaving}
            onApplyFiles={applyFiles}
            onApplyTranscript={applyTranscriptFile}
          />
        )}

        <Button
          type="button"
          variant="default"
          className="h-auto w-full justify-center gap-2 rounded-xl py-4 text-lg font-bold"
          disabled={
            (yt.youtubeMode
              ? !yt.youtubeReady || !onSubmitYoutube
              : batch
                ? batchReady.length === 0
                : !mediaFile || !lessonName || !!mediaNameConflict) || isSaving
          }
          onClick={() => void (yt.youtubeMode ? handleSubmitYoutube() : batch ? handleSubmitBatch() : handleSubmit())}
        >
          {isSaving ? (
            <>
              <span className="inline-block h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-current" aria-hidden />
              {batchProgress
                ? `Uploading ${batchProgress.index + 1}/${batchProgress.total}… ${batchProgress.percent}%`
                : uploadPercent !== null && uploadPercent < 100
                  ? `Uploading… ${uploadPercent}%`
                  : 'Saving…'}
            </>
          ) : batch ? (
            `Create ${batchReady.length} ${batchReady.length === 1 ? 'lesson' : 'lessons'}`
          ) : (
            'Create'
          )}
        </Button>
        {isSaving && uploadPercent !== null && (
          <div
            className="h-1.5 w-full overflow-hidden rounded-full bg-gray-700"
            role="progressbar"
            aria-label="Upload progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={uploadPercent}
          >
            <div className="h-full rounded-full bg-gray-200 transition-[width] duration-200" style={{ width: `${uploadPercent}%` }} />
          </div>
        )}
      </div>
    </ModalShell>
  );
}
