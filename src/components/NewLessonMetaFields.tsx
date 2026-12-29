'use client';

import React from 'react';

interface NewLessonMetaFieldsProps {
  showName: boolean;
  lessonName: string;
  onLessonNameChange: (value: string) => void;
  folderId: string | null;
  onFolderIdChange: (folderId: string | null) => void;
  folders: Array<{ id: string; name: string }>;
  canSuggest: boolean;
  isSuggesting: boolean;
  onSuggest: () => void;
  isSaving: boolean;
}

export function NewLessonMetaFields({
  showName,
  lessonName,
  onLessonNameChange,
  folderId,
  onFolderIdChange,
  folders,
  canSuggest,
  isSuggesting,
  onSuggest,
  isSaving,
}: NewLessonMetaFieldsProps) {
  return (
    <>
      {showName && (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <label className="block text-sm font-medium text-gray-400">Name</label>
            {canSuggest && (
              <button
                type="button"
                disabled={isSaving || isSuggesting}
                onClick={onSuggest}
                className="text-xs text-gray-400 hover:text-gray-100 disabled:opacity-50"
              >
                {isSuggesting ? 'Suggesting…' : 'Suggest'}
              </button>
            )}
          </div>
          <input
            className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-3 text-base text-white focus:outline-none focus:border-gray-500"
            placeholder=""
            value={lessonName}
            onChange={(e) => onLessonNameChange(e.target.value)}
            autoCorrect="off"
            autoCapitalize="off"
            disabled={isSaving}
          />
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-gray-400 mb-2">Folder</label>
        <select
          className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-3 text-base text-white focus:outline-none focus:border-gray-500"
          value={folderId ?? ''}
          onChange={(e) => onFolderIdChange(e.target.value ? e.target.value : null)}
          disabled={isSaving}
        >
          <option value="">(Root)</option>
          {folders.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </div>
    </>
  );
}
