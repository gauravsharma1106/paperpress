'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { QuestionBankFolder } from '@/types/exam';
import {
  loadQuestionFolders,
  createQuestionFolder,
  ensureFolderPath,
  formatFolderPathLabel,
} from '@/lib/storage';
import { X, Folder, FolderPlus, Check, ChevronRight, Loader2 } from 'lucide-react';

interface SaveToFolderModalProps {
  open: boolean;
  title: string;
  count: number;
  defaultPathHint?: string;
  isSaving?: boolean;
  onClose: () => void;
  onConfirm: (folderId: string | null, pathLabel: string) => void | Promise<void>;
}

/**
 * Lets teachers pick an existing nested folder (Class → Subject → Book → Chapter/Poem)
 * or create a new multi-level path on the spot before saving question(s) to the bank.
 */
export const SaveToFolderModal: React.FC<SaveToFolderModalProps> = ({
  open,
  title,
  count,
  defaultPathHint = '',
  isSaving = false,
  onClose,
  onConfirm,
}) => {
  const [folders, setFolders] = useState<QuestionBankFolder[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [newChildName, setNewChildName] = useState('');
  const [quickPath, setQuickPath] = useState('');

  useEffect(() => {
    if (open) {
      setFolders(loadQuestionFolders());
      setNewChildName('');
      setQuickPath(defaultPathHint);
    }
  }, [open, defaultPathHint]);

  const orderedFolders = useMemo(() => {
    const out: Array<{ folder: QuestionBankFolder; depth: number }> = [];
    const walk = (parentId: string | null, depth: number) => {
      const children = folders
        .filter((f) => f.parentId === parentId)
        .sort((a, b) => a.name.localeCompare(b.name));
      for (const ch of children) {
        out.push({ folder: ch, depth });
        walk(ch.id, depth + 1);
      }
    };
    walk(null, 0);
    return out;
  }, [folders]);

  if (!open) return null;

  const handleAddSubfolder = () => {
    const clean = newChildName.trim();
    if (!clean) return;
    const res = createQuestionFolder(clean, selectedFolderId);
    setFolders(res.folders);
    setSelectedFolderId(res.folder.id);
    setNewChildName('');
  };

  const handleCreateQuickPath = () => {
    const segs = quickPath
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);
    if (segs.length === 0) return;
    const res = ensureFolderPath(segs);
    setFolders(res.folders);
    setSelectedFolderId(res.folderId);
    setQuickPath('');
  };

  const handleSave = async () => {
    if (isSaving) return;
    const label = selectedFolderId
      ? formatFolderPathLabel(selectedFolderId, folders)
      : 'All Questions (Root)';
    await onConfirm(selectedFolderId, label);
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-3 print:hidden">
      <div className="bg-[#fffefc] rounded-xl border border-[#dcd6ca] shadow-2xl max-w-md w-full overflow-hidden">
        <div className="px-4 py-3 border-b border-[#e0dbd1] bg-[#f8f5ef] flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-[#1c1917]">{title}</h3>
            <p className="text-[11px] text-[#78716c]">
              Saving {count} question{count !== 1 ? 's' : ''} — choose a folder or create one
            </p>
          </div>
          <button onClick={onClose} className="p-1 text-[#57534e] hover:text-[#1c1917]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 text-xs relative">
          {isSaving ? (
            <div className="py-4 space-y-3">
              <div className="px-3 py-2.5 rounded-lg bg-[#eef2f6] border border-[#c8d4e3] text-[#1b365d] flex items-center gap-2.5">
                <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
                <div>
                  <p className="font-semibold text-xs">
                    Saving {count} question{count !== 1 ? 's' : ''} to Question Bank...
                  </p>
                  <p className="text-[11px] opacity-80">
                    Checking duplicates and syncing to cloud. Please wait a moment.
                  </p>
                </div>
              </div>
              <div className="space-y-2 animate-pulse">
                {[90, 74, 82].map((w, idx) => (
                  <div key={idx} className="p-2.5 rounded-md border border-[#ece7dd] bg-white space-y-1.5">
                    <div className="h-3 rounded bg-[#ebe6dc]" style={{ width: `${w}%` }} />
                    <div className="h-2.5 rounded bg-[#f3efe7]" style={{ width: `${w - 22}%` }} />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
          {/* Quick multi-level path creator */}
          <div className="space-y-1">
            <label className="text-[10px] font-semibold uppercase tracking-wider text-[#78716c] block">
              Create nested path (separate with <code>/</code>)
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={quickPath}
                onChange={(e) => setQuickPath(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreateQuickPath()}
                placeholder="Class X / English / First Flight / Dust of Snow"
                className="flex-1 px-2.5 py-1.5 rounded border border-[#d6d0c4] bg-white text-xs"
              />
              <button
                type="button"
                onClick={handleCreateQuickPath}
                className="px-2.5 py-1.5 rounded border border-[#1b365d] text-[#1b365d] hover:bg-[#1b365d] hover:text-white font-medium whitespace-nowrap"
              >
                Create
              </button>
            </div>
          </div>

          {/* Existing Folder Tree */}
          <div className="border border-[#e0dbd1] rounded-md max-h-56 overflow-y-auto bg-white divide-y divide-[#f2efe9]">
            <button
              type="button"
              onClick={() => setSelectedFolderId(null)}
              className={`w-full text-left px-3 py-2 flex items-center gap-2 ${
                selectedFolderId === null
                  ? 'bg-[#eef2f6] text-[#1b365d] font-semibold'
                  : 'text-[#44403c] hover:bg-[#faf8f4]'
              }`}
            >
              <Folder className="w-3.5 h-3.5 flex-shrink-0" />
              <span>Root (No folder)</span>
              {selectedFolderId === null && <Check className="w-3.5 h-3.5 ml-auto" />}
            </button>

            {orderedFolders.map(({ folder, depth }) => {
              const active = selectedFolderId === folder.id;
              return (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => setSelectedFolderId(folder.id)}
                  style={{ paddingLeft: `${12 + depth * 18}px` }}
                  className={`w-full text-left pr-3 py-1.5 flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#eef2f6] text-[#1b365d] font-semibold'
                      : 'text-[#44403c] hover:bg-[#faf8f4]'
                  }`}
                >
                  {depth > 0 && <ChevronRight className="w-3 h-3 text-[#a8a29e] flex-shrink-0" />}
                  <Folder className="w-3.5 h-3.5 flex-shrink-0 text-[#b44c2a]/80" />
                  <span className="truncate">{folder.name}</span>
                  {active && <Check className="w-3.5 h-3.5 ml-auto flex-shrink-0" />}
                </button>
              );
            })}
          </div>

          {/* Add direct subfolder under currently selected folder */}
          <div className="flex gap-1.5">
            <input
              type="text"
              value={newChildName}
              onChange={(e) => setNewChildName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddSubfolder()}
              placeholder={
                selectedFolderId
                  ? `New subfolder inside "${
                      folders.find((f) => f.id === selectedFolderId)?.name || 'folder'
                    }"...`
                  : 'New root folder (e.g. Class X)...'
              }
              className="flex-1 px-2.5 py-1.5 rounded border border-[#d6d0c4] bg-white text-xs"
            />
            <button
              type="button"
              onClick={handleAddSubfolder}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#d6d0c4] bg-[#faf8f4] hover:bg-[#e9e4da] font-medium whitespace-nowrap"
            >
              <FolderPlus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
            </>
          )}
        </div>

        <div className="px-4 py-3 border-t border-[#e0dbd1] bg-[#f8f5ef] flex items-center justify-between gap-2">
          <span className="text-[11px] text-[#57534e] truncate">
            →{' '}
            <strong>
              {selectedFolderId
                ? formatFolderPathLabel(selectedFolderId, folders)
                : 'Root (No folder)'}
            </strong>
          </span>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-3 py-1.5 rounded border border-[#d6d0c4] bg-white text-xs font-medium text-[#44403c] disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-[#1b365d] hover:bg-[#142847] text-white text-xs font-medium disabled:opacity-60"
            >
              {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isSaving ? 'Saving...' : 'Save Here'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
