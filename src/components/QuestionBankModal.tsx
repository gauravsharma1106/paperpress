'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { SavedQuestionBankItem, QuestionBankFolder, QuestionItem } from '@/types/exam';
import {
  loadQuestionBank,
  deleteFromQuestionBank,
  saveQuestionBank,
  moveQuestionToFolder,
  loadQuestionFolders,
  createQuestionFolder,
  renameQuestionFolder,
  deleteQuestionFolder,
  moveQuestionFolder,
  copyQuestionFolder,
  saveQuestionFolders,
  getDescendantFolderIds,
  getFolderPath,
  formatFolderPathLabel,
  normalizeBankQuestionFingerprint,
  exportJsonDownload,
} from '@/lib/storage';
import {
  X,
  Search,
  Plus,
  Trash2,
  Download,
  Upload,
  BookOpen,
  Folder,
  FolderOpen,
  FolderPlus,
  FolderInput,
  Copy,
  ChevronRight,
  ChevronDown,
  Pencil,
  Check,
  Loader2,
} from 'lucide-react';
import { useAuth } from './AuthProvider';
import { pullCloudLibraryToLocal } from '@/lib/cloud-sync';

interface QuestionBankModalProps {
  open: boolean;
  onClose: () => void;
  onInsertQuestion: (q: QuestionItem) => void;
  onBuildPaperFromSelection?: (qs: QuestionItem[]) => void;
  onSaveAllCurrent?: () => void;
  currentQuestionCount?: number;
  insertSelectedLabel?: string;
  isUploading?: boolean;
}

const FolderTreeSkeleton: React.FC = () => (
  <div className="space-y-2 p-2 animate-pulse" aria-label="Loading folders">
    {[80, 64, 72, 58, 76].map((w, idx) => (
      <div
        key={idx}
        style={{ paddingLeft: `${idx % 2 === 1 ? 18 : 6}px` }}
        className="flex items-center gap-2 py-1"
      >
        <div className="w-3.5 h-3.5 rounded bg-[#e6e0d5] flex-shrink-0" />
        <div className="h-3 rounded bg-[#e6e0d5]" style={{ width: `${w}%` }} />
      </div>
    ))}
  </div>
);

const QuestionListSkeleton: React.FC = () => (
  <div className="space-y-2.5 animate-pulse" aria-label="Loading questions">
    {[0, 1, 2, 3, 4].map((idx) => (
      <div
        key={idx}
        className="p-3.5 rounded-lg border border-[#e6e0d5] bg-white flex items-start gap-3"
      >
        <div className="w-4 h-4 mt-0.5 rounded bg-[#ebe6dc] flex-shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-3.5 rounded bg-[#ebe6dc] w-[92%]" />
          <div className="h-3 rounded bg-[#f1ede5] w-[68%]" />
          <div className="flex items-center gap-2 pt-1">
            <div className="h-4 w-24 rounded bg-[#f2e8e2]" />
            <div className="h-4 w-16 rounded bg-[#efeae0]" />
            <div className="h-4 w-14 rounded bg-[#f1ede5]" />
          </div>
        </div>
        <div className="h-7 w-14 rounded bg-[#ebe6dc] flex-shrink-0" />
      </div>
    ))}
  </div>
);

export const QuestionBankModal: React.FC<QuestionBankModalProps> = ({
  open,
  onClose,
  onInsertQuestion,
  onBuildPaperFromSelection,
  onSaveAllCurrent,
  currentQuestionCount = 0,
  insertSelectedLabel = 'Insert Selected into Paper',
  isUploading = false,
}) => {
  const { user, configured } = useAuth();
  const [items, setItems] = useState<SavedQuestionBankItem[]>([]);
  const [folders, setFolders] = useState<QuestionBankFolder[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [loadingMessage, setLoadingMessage] = useState<string>('Loading Question Bank...');
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [includeSubfolders, setIncludeSubfolders] = useState(true);
  const [addingUnderId, setAddingUnderId] = useState<string | 'root' | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  // Move / Copy folder modal state
  const [folderAction, setFolderAction] = useState<{
    mode: 'move' | 'copy';
    folderId: string;
    destParentId: string | null;
  } | null>(null);

  const importRef = useRef<HTMLInputElement>(null);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2800);
  };

  const refresh = () => {
    setFolders(loadQuestionFolders());
    setItems(loadQuestionBank());
  };

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setSelectedIds([]);
    setAddingUnderId(null);
    setRenamingId(null);
    setFolderAction(null);

    const loadAll = async () => {
      const localFolders = loadQuestionFolders();
      const localItems = loadQuestionBank();
      setFolders(localFolders);
      setItems(localItems);

      if (user && configured) {
        setIsLoading(true);
        setLoadingMessage('Syncing latest questions from cloud...');
        try {
          const synced = await pullCloudLibraryToLocal(user.id);
          if (!cancelled) {
            setFolders(synced.folders);
            setItems(synced.bankItems);
          }
        } catch {
          // keep local snapshot silently when offline
        } finally {
          if (!cancelled) setIsLoading(false);
        }
      } else {
        // Brief skeleton frame so modal open always feels responsive
        setIsLoading(true);
        setLoadingMessage('Loading saved questions...');
        setTimeout(() => {
          if (!cancelled) setIsLoading(false);
        }, 160);
      }
    };

    loadAll();
    return () => {
      cancelled = true;
    };
  }, [open, user, configured]);

  useEffect(() => {
    if (!activeFolderId) return;
    const path = getFolderPath(activeFolderId, folders);
    if (path.length > 0) {
      setExpandedIds((prev) => {
        const next = new Set(prev);
        path.forEach((p) => next.add(p.id));
        return next;
      });
    }
  }, [activeFolderId, folders]);

  const folderQuestionCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const f of folders) {
      const desc = getDescendantFolderIds(f.id, folders);
      counts.set(f.id, items.filter((i) => i.folderId && desc.has(i.folderId)).length);
    }
    return counts;
  }, [folders, items]);

  const matchingFolders = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return folders.filter((f) => f.name.toLowerCase().includes(q)).slice(0, 6);
  }, [folders, query]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const allowedFolders =
      activeFolderId && includeSubfolders
        ? getDescendantFolderIds(activeFolderId, folders)
        : activeFolderId
        ? new Set([activeFolderId])
        : null;

    return items.filter((i) => {
      if (allowedFolders && (!i.folderId || !allowedFolders.has(i.folderId))) return false;
      if (difficultyFilter !== 'all' && i.difficulty !== difficultyFilter) return false;
      if (!q) return true;
      const folderLabel = formatFolderPathLabel(i.folderId, folders).toLowerCase();
      return (
        i.question.text.toLowerCase().includes(q) ||
        i.chapter.toLowerCase().includes(q) ||
        i.subject.toLowerCase().includes(q) ||
        folderLabel.includes(q)
      );
    });
  }, [items, folders, activeFolderId, includeSubfolders, query, difficultyFilter]);

  const orderedFoldersForPicker = useMemo(() => {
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

  const activeFolder = folders.find((f) => f.id === activeFolderId) || null;

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const commitNewFolder = () => {
    const name = newFolderName.trim();
    if (!name || !addingUnderId) return;
    const parentId = addingUnderId === 'root' ? null : addingUnderId;
    const res = createQuestionFolder(name, parentId);
    setFolders(res.folders);
    if (parentId) {
      setExpandedIds((prev) => new Set(prev).add(parentId));
    }
    setActiveFolderId(res.folder.id);
    setNewFolderName('');
    setAddingUnderId(null);
    showNotice(`Created "${res.folder.name}"`);
  };

  const commitRename = () => {
    if (!renamingId || !renameText.trim()) {
      setRenamingId(null);
      return;
    }
    setFolders(renameQuestionFolder(renamingId, renameText));
    setRenamingId(null);
    setRenameText('');
  };

  const handleDeleteFolder = (f: QuestionBankFolder) => {
    if (!confirm(`Delete folder "${f.name}"? Questions inside will move up one level.`)) return;
    const res = deleteQuestionFolder(f.id);
    setFolders(res.folders);
    setItems(res.items);
    if (activeFolderId === f.id) setActiveFolderId(f.parentId);
    showNotice(`Deleted "${f.name}"`);
  };

  const handleConfirmFolderAction = () => {
    if (!folderAction) return;
    const srcFolder = folders.find((f) => f.id === folderAction.folderId);
    if (folderAction.mode === 'move') {
      const res = moveQuestionFolder(folderAction.folderId, folderAction.destParentId);
      if (!res.ok) {
        alert(res.error || 'Could not move folder.');
        return;
      }
      setFolders(res.folders);
      if (folderAction.destParentId) {
        setExpandedIds((prev) => new Set(prev).add(folderAction.destParentId!));
      }
      showNotice(
        `Moved "${srcFolder?.name}" → ${
          folderAction.destParentId
            ? formatFolderPathLabel(folderAction.destParentId, res.folders)
            : 'Root'
        }`
      );
    } else {
      const res = copyQuestionFolder(folderAction.folderId, folderAction.destParentId);
      if (!res.ok) {
        alert(res.error || 'Could not copy folder.');
        return;
      }
      setFolders(res.folders);
      setItems(res.items);
      if (folderAction.destParentId) {
        setExpandedIds((prev) => new Set(prev).add(folderAction.destParentId!));
      }
      if (res.copiedFolderId) setActiveFolderId(res.copiedFolderId);
      showNotice(
        `Copied "${srcFolder?.name}" (${res.copiedCount} questions) → ${
          folderAction.destParentId
            ? formatFolderPathLabel(folderAction.destParentId, res.folders)
            : 'Root'
        }`
      );
    }
    setFolderAction(null);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleDeleteItem = (id: string) => {
    setItems(deleteFromQuestionBank(id));
    setSelectedIds((prev) => prev.filter((x) => x !== id));
  };

  const handleMoveItem = (itemId: string, folderId: string | null) => {
    setItems(moveQuestionToFolder(itemId, folderId));
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsImporting(true);
    setLoadingMessage('Importing questions & checking duplicates...');
    try {
      const parsed = JSON.parse(await file.text());
      const incomingItems: SavedQuestionBankItem[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.items)
        ? parsed.items
        : [];
      const incomingFolders: QuestionBankFolder[] = Array.isArray(parsed?.folders)
        ? parsed.folders
        : [];

      if (incomingFolders.length > 0) {
        const nextFolders = [
          ...folders,
          ...incomingFolders.filter((nf) => !folders.some((ef) => ef.id === nf.id)),
        ];
        saveQuestionFolders(nextFolders);
        setFolders(nextFolders);
      }

      // Strictly block duplicate questions on import too!
      const seen = new Set(items.map((i) => normalizeBankQuestionFingerprint(i.question.text)));
      const uniqueIncoming: SavedQuestionBankItem[] = [];
      let skipped = 0;
      for (const inc of incomingItems) {
        const fp = normalizeBankQuestionFingerprint(inc.question?.text || '');
        if (!fp || seen.has(fp)) {
          skipped++;
          continue;
        }
        seen.add(fp);
        uniqueIncoming.push(inc);
      }
      const mergedItems = [...uniqueIncoming, ...items];
      saveQuestionBank(mergedItems);
      setItems(mergedItems);
      showNotice(
        `Imported ${uniqueIncoming.length} new question(s)${
          skipped > 0 ? `, skipped ${skipped} duplicate(s)` : ''
        }`
      );
    } catch {
      alert('Invalid Question Bank JSON file.');
    } finally {
      setIsImporting(false);
    }
    e.target.value = '';
  };

  const handleExport = () => {
    exportJsonDownload({ folders, items }, 'PaperPress_Question_Bank.json');
  };

  const handleInsertSelected = () => {
    const chosen = items
      .filter((i) => selectedIds.includes(i.id))
      .map((i) => ({
        ...JSON.parse(JSON.stringify(i.question)),
        id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      }));
    if (onBuildPaperFromSelection) onBuildPaperFromSelection(chosen);
    else chosen.forEach((q) => onInsertQuestion(q));
    onClose();
  };

  const renderFolderTree = (parentId: string | null, depth: number) => {
    const children = folders
      .filter((f) => f.parentId === parentId)
      .sort((a, b) => a.name.localeCompare(b.name));

    return children.map((f) => {
      const hasKids = folders.some((c) => c.parentId === f.id);
      const isExpanded = expandedIds.has(f.id);
      const isActive = activeFolderId === f.id;
      const count = folderQuestionCounts.get(f.id) || 0;

      return (
        <div key={f.id}>
          <div
            style={{ paddingLeft: `${6 + depth * 13}px` }}
            className={`group flex items-center gap-0.5 pr-1 py-1.5 rounded text-xs cursor-pointer transition-colors ${
              isActive
                ? 'bg-[#eef2f6] text-[#1b365d] font-semibold'
                : 'text-[#44403c] hover:bg-[#f2efe9]'
            }`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleExpand(f.id);
              }}
              className="p-0.5 text-[#a8a29e] hover:text-[#1c1917] flex-shrink-0"
            >
              {hasKids ? (
                isExpanded ? (
                  <ChevronDown className="w-3 h-3" />
                ) : (
                  <ChevronRight className="w-3 h-3" />
                )
              ) : (
                <span className="w-3 inline-block" />
              )}
            </button>

            {renamingId === f.id ? (
              <input
                autoFocus
                value={renameText}
                onChange={(e) => setRenameText(e.target.value)}
                onBlur={commitRename}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitRename();
                  if (e.key === 'Escape') setRenamingId(null);
                }}
                className="flex-1 min-w-0 px-1 py-0.5 border border-[#1b365d] rounded bg-white text-xs"
              />
            ) : (
              <button
                type="button"
                onClick={() => setActiveFolderId(f.id)}
                className="flex-1 min-w-0 flex items-center gap-1.5 text-left"
              >
                {isActive || isExpanded ? (
                  <FolderOpen className="w-3.5 h-3.5 text-[#b44c2a] flex-shrink-0" />
                ) : (
                  <Folder className="w-3.5 h-3.5 text-[#78716c] flex-shrink-0" />
                )}
                <span className="truncate">{f.name}</span>
                <span className="text-[10px] text-[#a8a29e] tabular-nums ml-auto pr-0.5">{count}</span>
              </button>
            )}

            {/* Always-visible quick subfolder button (super easy on desktop & mobile!) */}
            {renamingId !== f.id && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setAddingUnderId(f.id);
                  setExpandedIds((prev) => new Set(prev).add(f.id));
                  setNewFolderName('');
                }}
                className="p-0.5 rounded text-[#78716c] hover:text-[#1b365d] hover:bg-white/80 flex-shrink-0"
                title={`Add subfolder inside "${f.name}"`}
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {addingUnderId === f.id && (
            <div
              style={{ paddingLeft: `${22 + depth * 13}px` }}
              className="pr-2 py-1 flex items-center gap-1"
            >
              <input
                autoFocus
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitNewFolder();
                  if (e.key === 'Escape') setAddingUnderId(null);
                }}
                placeholder={`Subfolder in ${f.name}...`}
                className="flex-1 min-w-0 px-2 py-1 text-[11px] border border-[#1b365d] rounded bg-white"
              />
              <button
                type="button"
                onClick={commitNewFolder}
                className="px-2 py-1 text-[10px] rounded bg-[#1b365d] text-white font-medium"
              >
                Add
              </button>
            </div>
          )}

          {isExpanded && renderFolderTree(f.id, depth + 1)}
        </div>
      );
    });
  };

  const breadcrumbs = getFolderPath(activeFolderId, folders);

  const disabledForFolderAction = folderAction
    ? getDescendantFolderIds(folderAction.folderId, folders)
    : new Set<string>();

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-2 sm:p-5 print:hidden">
      <div className="bg-[#fffefc] rounded-xl border border-[#dcd6ca] shadow-2xl max-w-5xl w-full h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#e0dbd1] bg-[#f8f5ef] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#1b365d]" />
            <h2 className="font-display text-lg font-bold text-[#1c1917]">
              Question Bank ({items.length})
            </h2>
              {isImporting || isUploading || isLoading ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#eef2f6] border border-[#c8d4e3] text-[#1b365d] text-[11px] font-medium">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>{isUploading ? 'Saving questions...' : loadingMessage}</span>
                </span>
              ) : null}
              {!isLoading && !isImporting && !isUploading && notice && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#edf5f0] border border-[#b7dcc6] text-[#2d6a4f] text-[11px] font-medium">
                <Check className="w-3 h-3" /> {notice}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onSaveAllCurrent && currentQuestionCount > 0 && (
              <button
                onClick={() => {
                  onSaveAllCurrent();
                  setTimeout(refresh, 150);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#1b365d] hover:bg-[#142847] text-white text-[11px] font-medium"
              >
                <Plus className="w-3 h-3" /> Save Paper ({currentQuestionCount})
              </button>
            )}
            <input
              ref={importRef}
              type="file"
              accept="application/json"
              onChange={handleImport}
              className="hidden"
            />
            <button
              onClick={() => importRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#d6d0c4] bg-white hover:bg-[#e9e4da] text-[11px] font-medium text-[#44403c]"
            >
              <Upload className="w-3 h-3" /> Import
            </button>
            <button
              onClick={handleExport}
              disabled={items.length === 0 && folders.length === 0}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#d6d0c4] bg-white hover:bg-[#e9e4da] text-[11px] font-medium text-[#44403c] disabled:opacity-40"
            >
              <Download className="w-3 h-3" /> Export
            </button>
            <button
              onClick={onClose}
              className="p-1 text-[#57534e] hover:text-[#1c1917]"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body: Left Folder Tree + Right Question List */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          <aside className="md:w-72 border-b md:border-b-0 md:border-r border-[#e0dbd1] bg-[#faf8f4] flex flex-col max-h-56 md:max-h-none overflow-hidden flex-shrink-0">
            {/* Easy, always-visible folder creation strip */}
            <div className="px-2.5 py-2 border-b border-[#ece7dd] flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setAddingUnderId('root');
                  setNewFolderName('');
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#1b365d] bg-[#1b365d] text-white text-[10.5px] font-medium"
              >
                <FolderPlus className="w-3 h-3" /> New Folder
              </button>
              {activeFolder && (
                <button
                  type="button"
                  onClick={() => {
                    setAddingUnderId(activeFolder.id);
                    setExpandedIds((prev) => new Set(prev).add(activeFolder.id));
                    setNewFolderName('');
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#d6d0c4] bg-white hover:bg-[#e9e4da] text-[10.5px] font-medium text-[#1c1917] max-w-[140px] truncate"
                  title={`Create subfolder inside ${activeFolder.name}`}
                >
                  <Plus className="w-3 h-3 flex-shrink-0" />
                  <span className="truncate">In {activeFolder.name}</span>
                </button>
              )}
            </div>

            {/* Always-visible Move / Copy / Rename / Delete strip for selected folder */}
            {activeFolder && (
              <div className="px-2.5 py-1.5 border-b border-[#ece7dd] bg-[#f2efe9] flex items-center justify-between gap-1 text-[10.5px]">
                <button
                  type="button"
                  onClick={() =>
                    setFolderAction({
                      mode: 'move',
                      folderId: activeFolder.id,
                      destParentId: activeFolder.parentId,
                    })
                  }
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-[#d6d0c4] hover:bg-[#eef2f6] text-[#1b365d] font-medium"
                  title="Move folder into another folder"
                >
                  <FolderInput className="w-3 h-3" /> Move
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setFolderAction({
                      mode: 'copy',
                      folderId: activeFolder.id,
                      destParentId: activeFolder.parentId,
                    })
                  }
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-[#d6d0c4] hover:bg-[#edf5f0] text-[#2d6a4f] font-medium"
                  title="Copy folder (with subfolders & questions) into another folder"
                >
                  <Copy className="w-3 h-3" /> Copy
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRenamingId(activeFolder.id);
                    setRenameText(activeFolder.name);
                  }}
                  className="p-1 rounded bg-white border border-[#d6d0c4] text-[#44403c] hover:text-[#1b365d]"
                  title="Rename folder"
                >
                  <Pencil className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteFolder(activeFolder)}
                  className="p-1 rounded bg-white border border-[#d6d0c4] text-[#44403c] hover:text-red-700"
                  title="Delete folder"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
              <button
                type="button"
                onClick={() => setActiveFolderId(null)}
                className={`w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs text-left ${
                  activeFolderId === null
                    ? 'bg-[#eef2f6] text-[#1b365d] font-semibold'
                    : 'text-[#44403c] hover:bg-[#f2efe9]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 flex-shrink-0" />
                <span>All Questions</span>
                <span className="text-[10px] text-[#a8a29e] tabular-nums ml-auto">
                  {items.length}
                </span>
              </button>

              {addingUnderId === 'root' && (
                <div className="px-2 py-1 flex items-center gap-1">
                  <input
                    autoFocus
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitNewFolder();
                      if (e.key === 'Escape') setAddingUnderId(null);
                    }}
                    placeholder="e.g. Class X..."
                    className="flex-1 min-w-0 px-2 py-1 text-[11px] border border-[#1b365d] rounded bg-white"
                  />
                  <button
                    type="button"
                    onClick={commitNewFolder}
                    className="px-2 py-1 text-[10px] rounded bg-[#1b365d] text-white font-medium"
                  >
                    Add
                  </button>
                </div>
              )}

              {isLoading && folders.length === 0 ? (
                <FolderTreeSkeleton />
              ) : (
                <>
                  {renderFolderTree(null, 0)}
                  {folders.length === 0 && addingUnderId !== 'root' && (
                    <p className="text-[11px] text-[#78716c] px-2 pt-3 leading-snug">
                      Click <strong>New Folder</strong> above to create Class → Subject → Book → Chapter/Poem folders.
                    </p>
                  )}
                </>
              )}
            </div>
          </aside>

          {/* Right main area */}
          <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[#ece7dd] space-y-2 flex-shrink-0">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center flex-wrap gap-1 text-[#57534e]">
                  <button
                    onClick={() => setActiveFolderId(null)}
                    className="hover:underline font-medium text-[#1b365d]"
                  >
                    All Questions
                  </button>
                  {breadcrumbs.map((b) => (
                    <React.Fragment key={b.id}>
                      <ChevronRight className="w-3 h-3 text-[#a8a29e]" />
                      <button
                        onClick={() => setActiveFolderId(b.id)}
                        className="hover:underline font-medium text-[#1c1917]"
                      >
                        {b.name}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
                {activeFolderId && (
                  <label className="inline-flex items-center gap-1.5 text-[10.5px] text-[#57534e] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeSubfolders}
                      onChange={(e) => setIncludeSubfolders(e.target.checked)}
                      className="accent-[#1b365d]"
                    />
                    Include subfolders
                  </label>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-[#78716c] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Jump to any chapter, book, poem, or question..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-md border border-[#d6d0c4] text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#1b365d]"
                  />
                </div>
                <select
                  value={difficultyFilter}
                  onChange={(e) => setDifficultyFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-md border border-[#d6d0c4] text-xs bg-white"
                >
                  <option value="all">All levels</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
                {filtered.length > 0 && onBuildPaperFromSelection && (
                  <button
                    type="button"
                    onClick={() => {
                      const chosen = filtered.map((i) => ({
                        ...JSON.parse(JSON.stringify(i.question)),
                        id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                      }));
                      onBuildPaperFromSelection(chosen);
                      onClose();
                    }}
                    className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-md bg-[#2d6a4f] hover:bg-[#23543e] text-white text-xs font-medium whitespace-nowrap"
                    title="Load all currently shown questions"
                  >
                    <Plus className="w-3.5 h-3.5" /> Load All ({filtered.length})
                  </button>
                )}
              </div>

              {matchingFolders.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                  <span className="text-[#78716c]">Open folder:</span>
                  {matchingFolders.map((mf) => (
                    <button
                      key={mf.id}
                      onClick={() => {
                        setActiveFolderId(mf.id);
                        setQuery('');
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#f8ede8] border border-[#e6c4b5] text-[#b44c2a] font-medium hover:bg-[#f2dfd6]"
                    >
                      <Folder className="w-3 h-3" />
                      {formatFolderPathLabel(mf.id, folders)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {isLoading || isImporting || isUploading ? (
                <div className="space-y-3">
                  <div className="px-3 py-2 rounded-lg bg-[#eef2f6] border border-[#c8d4e3] text-xs text-[#1b365d] flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
                    <span className="font-medium">
                      {isUploading
                        ? 'Saving & uploading questions to your Question Bank...'
                        : loadingMessage}
                    </span>
                  </div>
                  <QuestionListSkeleton />
                </div>
              ) : filtered.length === 0 ? (
                <div className="text-center py-12 text-xs text-[#78716c]">
                  {items.length === 0
                    ? 'Your Question Bank is empty. Duplicates are automatically blocked when saving.'
                    : 'No questions inside this folder / filter yet.'}
                </div>
              ) : (
                filtered.map((item) => {
                  const isSelected = selectedIds.includes(item.id);
                  const pathLbl = formatFolderPathLabel(item.folderId, folders);
                  return (
                    <div
                      key={item.id}
                      className={`p-3 rounded-lg border transition-colors flex items-start gap-3 ${
                        isSelected
                          ? 'border-[#1b365d] bg-[#f2f5f9]'
                          : 'border-[#e0dbd1] bg-white hover:border-[#c7c0b2]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelect(item.id)}
                        className="mt-1 accent-[#1b365d]"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs sm:text-[13px] text-[#1c1917] leading-snug">
                          {item.question.text}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                          {pathLbl && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#f8ede8] text-[#b44c2a] font-medium">
                              <Folder className="w-2.5 h-2.5" /> {pathLbl}
                            </span>
                          )}
                          <span className="px-1.5 py-0.5 rounded bg-[#f2efe9] text-[#57534e]">
                            {item.subject}
                          </span>
                          <span className="text-[#78716c] tabular-nums">
                            {item.question.marks ?? 0} marks · {item.question.type.toUpperCase()}
                          </span>
                          {folders.length > 0 && (
                            <select
                              value={item.folderId || ''}
                              onChange={(e) => handleMoveItem(item.id, e.target.value || null)}
                              className="ml-auto text-[10px] border border-[#e0dbd1] rounded px-1 py-0.5 bg-[#faf8f4] text-[#57534e]"
                              title="Move question to folder"
                            >
                              <option value="">Move: Root</option>
                              {folders.map((f) => (
                                <option key={f.id} value={f.id}>
                                  {formatFolderPathLabel(f.id, folders)}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          onClick={() =>
                            onInsertQuestion({
                              ...JSON.parse(JSON.stringify(item.question)),
                              id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#1b365d] text-[#1b365d] hover:bg-[#1b365d] hover:text-white text-[11px] font-medium transition-colors"
                        >
                          <Plus className="w-3 h-3" /> Add
                        </button>
                        <button
                          onClick={() => handleDeleteItem(item.id)}
                          className="p-1 text-[#a8a29e] hover:text-red-700"
                          title="Delete from bank"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {selectedIds.length > 0 && (
          <div className="px-4 py-3 border-t border-[#e0dbd1] bg-[#f8f5ef] flex items-center justify-between flex-shrink-0">
            <span className="text-xs font-medium text-[#44403c] tabular-nums">
              {selectedIds.length} question(s) selected
            </span>
            <button
              onClick={handleInsertSelected}
              className="px-4 py-1.5 rounded-md bg-[#1b365d] hover:bg-[#142847] text-white text-xs font-medium"
            >
              {insertSelectedLabel}
            </button>
          </div>
        )}
      </div>

      {/* Move / Copy Folder Picker Dialog */}
      {folderAction && (
        <div className="fixed inset-0 z-[70] bg-black/50 flex items-center justify-center p-4">
          <div className="bg-[#fffefc] rounded-xl border border-[#dcd6ca] shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-4 py-3 border-b border-[#e0dbd1] bg-[#f8f5ef] flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#1c1917]">
                {folderAction.mode === 'move' ? 'Move Folder' : 'Copy Folder'}
              </h3>
              <button
                onClick={() => setFolderAction(null)}
                className="p-1 text-[#57534e] hover:text-[#1c1917]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs">
              <p className="text-[#57534e]">
                Choose destination for{' '}
                <strong className="text-[#1c1917]">
                  &ldquo;{folders.find((f) => f.id === folderAction.folderId)?.name}&rdquo;
                </strong>
                {folderAction.mode === 'copy'
                  ? ' (includes all subfolders & questions)'
                  : ''}
                :
              </p>

              <div className="border border-[#e0dbd1] rounded-md max-h-60 overflow-y-auto bg-white divide-y divide-[#f2efe9]">
                <button
                  type="button"
                  onClick={() => setFolderAction({ ...folderAction, destParentId: null })}
                  className={`w-full text-left px-3 py-2 flex items-center gap-2 ${
                    folderAction.destParentId === null
                      ? 'bg-[#eef2f6] text-[#1b365d] font-semibold'
                      : 'text-[#44403c] hover:bg-[#faf8f4]'
                  }`}
                >
                  <Folder className="w-3.5 h-3.5" />
                  <span>Root (Top level)</span>
                  {folderAction.destParentId === null && <Check className="w-3.5 h-3.5 ml-auto" />}
                </button>
                {orderedFoldersForPicker.map(({ folder, depth }) => {
                  const disabled = disabledForFolderAction.has(folder.id);
                  const active = folderAction.destParentId === folder.id;
                  return (
                    <button
                      key={folder.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => setFolderAction({ ...folderAction, destParentId: folder.id })}
                      style={{ paddingLeft: `${12 + depth * 18}px` }}
                      className={`w-full text-left pr-3 py-1.5 flex items-center gap-1.5 ${
                        disabled
                          ? 'opacity-35 cursor-not-allowed'
                          : active
                          ? 'bg-[#eef2f6] text-[#1b365d] font-semibold'
                          : 'text-[#44403c] hover:bg-[#faf8f4]'
                      }`}
                    >
                      <Folder className="w-3.5 h-3.5 text-[#b44c2a]/80 flex-shrink-0" />
                      <span className="truncate">{folder.name}</span>
                      {active && <Check className="w-3.5 h-3.5 ml-auto" />}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="px-4 py-3 border-t border-[#e0dbd1] bg-[#f8f5ef] flex justify-end gap-2">
              <button
                onClick={() => setFolderAction(null)}
                className="px-3 py-1.5 rounded border border-[#d6d0c4] bg-white text-xs font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmFolderAction}
                className="px-3.5 py-1.5 rounded bg-[#1b365d] hover:bg-[#142847] text-white text-xs font-medium"
              >
                {folderAction.mode === 'move' ? 'Move Here' : 'Copy Here'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
