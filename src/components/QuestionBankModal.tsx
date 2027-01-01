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
  saveQuestionFolders,
  getDescendantFolderIds,
  getFolderPath,
  formatFolderPathLabel,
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
  ChevronRight,
  ChevronDown,
  Pencil,
} from 'lucide-react';

interface QuestionBankModalProps {
  open: boolean;
  onClose: () => void;
  onInsertQuestion: (q: QuestionItem) => void;
  onBuildPaperFromSelection?: (qs: QuestionItem[]) => void;
  onSaveAllCurrent?: () => void;
  currentQuestionCount?: number;
}

export const QuestionBankModal: React.FC<QuestionBankModalProps> = ({
  open,
  onClose,
  onInsertQuestion,
  onBuildPaperFromSelection,
  onSaveAllCurrent,
  currentQuestionCount = 0,
}) => {
  const [items, setItems] = useState<SavedQuestionBankItem[]>([]);
  const [folders, setFolders] = useState<QuestionBankFolder[]>([]);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null); // null = All Questions
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [includeSubfolders, setIncludeSubfolders] = useState(true);
  const [addingUnderId, setAddingUnderId] = useState<string | 'root' | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const importRef = useRef<HTMLInputElement>(null);

  const refresh = () => {
    const loadedFolders = loadQuestionFolders();
    setFolders(loadedFolders);
    setItems(loadQuestionBank());
  };

  useEffect(() => {
    if (open) {
      refresh();
      setSelectedIds([]);
      setAddingUnderId(null);
      setRenamingId(null);
    }
  }, [open]);

  // Expand all ancestors when active folder changes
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
      counts.set(
        f.id,
        items.filter((i) => i.folderId && desc.has(i.folderId)).length
      );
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

  if (!open) return null;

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
    try {
      const parsed = JSON.parse(await file.text());
      if (Array.isArray(parsed)) {
        const merged = [...parsed, ...items];
        saveQuestionBank(merged);
        setItems(merged);
      } else if (parsed && Array.isArray(parsed.items)) {
        const nextFolders = Array.isArray(parsed.folders)
          ? [...folders, ...parsed.folders.filter((nf: QuestionBankFolder) => !folders.some((ef) => ef.id === nf.id))]
          : folders;
        saveQuestionFolders(nextFolders);
        setFolders(nextFolders);
        const mergedItems = [...parsed.items, ...items];
        saveQuestionBank(mergedItems);
        setItems(mergedItems);
      }
    } catch {
      alert('Invalid Question Bank JSON file.');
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
            style={{ paddingLeft: `${8 + depth * 14}px` }}
            className={`group flex items-center gap-1 pr-1.5 py-1.5 rounded text-xs cursor-pointer transition-colors ${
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
                <span className="text-[10px] text-[#a8a29e] tabular-nums ml-auto">{count}</span>
              </button>
            )}

            {/* Hover actions: Add subfolder / Rename / Delete */}
            <div className="hidden group-hover:flex items-center gap-0.5 flex-shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setAddingUnderId(f.id);
                  setExpandedIds((prev) => new Set(prev).add(f.id));
                  setNewFolderName('');
                }}
                className="p-0.5 text-[#57534e] hover:text-[#1b365d]"
                title="Add subfolder"
              >
                <FolderPlus className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setRenamingId(f.id);
                  setRenameText(f.name);
                }}
                className="p-0.5 text-[#57534e] hover:text-[#1b365d]"
                title="Rename"
              >
                <Pencil className="w-2.5 h-2.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDeleteFolder(f);
                }}
                className="p-0.5 text-[#57534e] hover:text-red-700"
                title="Delete folder"
              >
                <Trash2 className="w-2.5 h-2.5" />
              </button>
            </div>
          </div>

          {/* Inline new subfolder input */}
          {addingUnderId === f.id && (
            <div
              style={{ paddingLeft: `${26 + depth * 14}px` }}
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
                placeholder="Subfolder name..."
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
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onSaveAllCurrent && currentQuestionCount > 0 && (
              <button
                onClick={() => {
                  onSaveAllCurrent();
                  setTimeout(refresh, 100);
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
            <button onClick={onClose} className="p-1 text-[#57534e] hover:text-[#1c1917]" aria-label="Close">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body: Left Folder Tree + Right Question List */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* Left sidebar: Multi-level Folders */}
          <aside className="md:w-64 lg:w-72 border-b md:border-b-0 md:border-r border-[#e0dbd1] bg-[#faf8f4] flex flex-col max-h-48 md:max-h-none overflow-hidden flex-shrink-0">
            <div className="px-3 py-2 border-b border-[#ece7dd] flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#78716c]">
                Folders (Class → Book → Ch.)
              </span>
              <button
                type="button"
                onClick={() => {
                  setAddingUnderId('root');
                  setNewFolderName('');
                }}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-[#d6d0c4] bg-white hover:bg-[#e9e4da] text-[10px] font-semibold text-[#1b365d]"
                title="Create new Class / root folder"
              >
                <FolderPlus className="w-3 h-3" /> New
              </button>
            </div>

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

              {renderFolderTree(null, 0)}

              {folders.length === 0 && addingUnderId !== 'root' && (
                <p className="text-[11px] text-[#78716c] px-2 pt-3 leading-snug">
                  Create nested folders like <strong>Class X → English → Book 1 → Poems → Dust of Snow</strong> to organize chapters.
                </p>
              )}
            </div>
          </aside>

          {/* Right main area */}
          <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
            {/* Breadcrumb + Search */}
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
              </div>

              {/* Direct folder/chapter quick-jump matches when searching */}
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

            {/* Question List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {filtered.length === 0 ? (
                <div className="text-center py-12 text-xs text-[#78716c]">
                  {items.length === 0
                    ? 'Your Question Bank is empty. Click "Save All" or the bookmark icon on any question in Step 3.'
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
                          {/* Move folder inline */}
                          {folders.length > 0 && (
                            <select
                              value={item.folderId || ''}
                              onChange={(e) => handleMoveItem(item.id, e.target.value || null)}
                              className="ml-auto text-[10px] border border-[#e0dbd1] rounded px-1 py-0.5 bg-[#faf8f4] text-[#57534e]"
                              title="Move to folder"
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

        {/* Footer when items selected */}
        {selectedIds.length > 0 && (
          <div className="px-4 py-3 border-t border-[#e0dbd1] bg-[#f8f5ef] flex items-center justify-between flex-shrink-0">
            <span className="text-xs font-medium text-[#44403c] tabular-nums">
              {selectedIds.length} question(s) selected
            </span>
            <button
              onClick={handleInsertSelected}
              className="px-4 py-1.5 rounded-md bg-[#1b365d] hover:bg-[#142847] text-white text-xs font-medium"
            >
              Insert Selected into Paper
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
