'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { SavedQuestionBankItem, QuestionItem } from '@/types/exam';
import {
  loadQuestionBank,
  deleteFromQuestionBank,
  saveQuestionBank,
  exportJsonDownload,
} from '@/lib/storage';
import { X, Search, Plus, Trash2, Download, Upload, BookOpen } from 'lucide-react';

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
  const [query, setQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setItems(loadQuestionBank());
      setSelectedIds([]);
    }
  }, [open]);

  const subjects = useMemo(() => {
    const s = new Set(items.map((i) => i.subject).filter(Boolean));
    return ['all', ...Array.from(s)];
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((i) => {
      if (subjectFilter !== 'all' && i.subject !== subjectFilter) return false;
      if (difficultyFilter !== 'all' && i.difficulty !== difficultyFilter) return false;
      if (!q) return true;
      return (
        i.question.text.toLowerCase().includes(q) ||
        i.chapter.toLowerCase().includes(q) ||
        i.subject.toLowerCase().includes(q)
      );
    });
  }, [items, query, subjectFilter, difficultyFilter]);

  if (!open) return null;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleDelete = (id: string) => {
    setItems(deleteFromQuestionBank(id));
    setSelectedIds((prev) => prev.filter((x) => x !== id));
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
      }
    } catch {
      alert('Invalid Question Bank JSON file.');
    }
    e.target.value = '';
  };

  const handleInsertSelected = () => {
    const chosen = items
      .filter((i) => selectedIds.includes(i.id))
      .map((i) => ({ ...JSON.parse(JSON.stringify(i.question)), id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}` }));
    if (onBuildPaperFromSelection) {
      onBuildPaperFromSelection(chosen);
    } else {
      chosen.forEach((q) => onInsertQuestion(q));
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-6 print:hidden">
      <div className="bg-[#fffefc] rounded-xl border border-[#dcd6ca] shadow-2xl max-w-4xl w-full max-h-[86vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#e0dbd1] bg-[#f8f5ef] flex items-center justify-between gap-3">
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
                  setItems(loadQuestionBank());
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#1b365d] hover:bg-[#142847] text-white text-[11px] font-medium"
                title="Save all questions from the current paper to this bank"
              >
                <Plus className="w-3 h-3" /> Save All ({currentQuestionCount})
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
              title="Import bank JSON"
            >
              <Upload className="w-3 h-3" /> Import
            </button>
            <button
              onClick={() => exportJsonDownload(items, 'PaperPress_Question_Bank.json')}
              disabled={items.length === 0}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#d6d0c4] bg-white hover:bg-[#e9e4da] text-[11px] font-medium text-[#44403c] disabled:opacity-40"
              title="Export bank JSON"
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

        {/* Filters */}
        <div className="px-4 sm:px-5 py-3 border-b border-[#ece7dd] flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-[#78716c] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search questions or chapters..."
              className="w-full pl-8 pr-3 py-1.5 rounded-md border border-[#d6d0c4] text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#1b365d]"
            />
          </div>
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-[#d6d0c4] text-xs bg-white"
          >
            {subjects.map((s) => (
              <option key={s} value={s}>
                {s === 'all' ? 'All subjects' : s}
              </option>
            ))}
          </select>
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

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-xs text-[#78716c]">
              {items.length === 0
                ? 'Your Question Bank is empty. In Step 3 (Editor), click "Save to Bank" on any question to build a reusable library.'
                : 'No questions match your search filters.'}
            </div>
          ) : (
            filtered.map((item) => {
              const isSelected = selectedIds.includes(item.id);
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
                      <span className="px-1.5 py-0.5 rounded bg-[#f2efe9] text-[#57534e] font-medium">
                        {item.subject}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-[#f2efe9] text-[#57534e]">
                        {item.chapter}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded uppercase font-semibold ${
                          item.difficulty === 'easy'
                            ? 'bg-[#edf5f0] text-[#2d6a4f]'
                            : item.difficulty === 'hard'
                            ? 'bg-[#fdf0ee] text-[#b42318]'
                            : 'bg-[#fdf4ee] text-[#9e3e1f]'
                        }`}
                      >
                        {item.difficulty}
                      </span>
                      <span className="text-[#78716c] tabular-nums">
                        {item.question.marks ?? 0} marks · {item.question.type.toUpperCase()}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                      onClick={() => {
                        onInsertQuestion({
                          ...JSON.parse(JSON.stringify(item.question)),
                          id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                        });
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#1b365d] text-[#1b365d] hover:bg-[#1b365d] hover:text-white text-[11px] font-medium transition-colors"
                    >
                      <Plus className="w-3 h-3" /> Add
                    </button>
                    <button
                      onClick={() => handleDelete(item.id)}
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

        {/* Footer when items selected */}
        {selectedIds.length > 0 && (
          <div className="px-4 sm:px-5 py-3 border-t border-[#e0dbd1] bg-[#f8f5ef] flex items-center justify-between">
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
