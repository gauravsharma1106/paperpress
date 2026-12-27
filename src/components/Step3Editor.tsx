'use client';

import React, { useState, useMemo, useRef, useCallback } from 'react';
import { ExamPaper, ExamSection, QuestionItem, McqLayout } from '@/types/exam';
import { A4PaperPreview } from './A4PaperPreview';
import { ZoomablePreviewViewport } from './ZoomablePreviewViewport';
import { MathRenderer } from './MathRenderer';
import {
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Plus,
  Image as ImageIcon,
  ArrowRight,
  X,
  Edit3,
  FileText,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Check,
  AlertCircle,
} from 'lucide-react';

interface Step3EditorProps {
  paper: ExamPaper;
  onChange: (updatedPaper: ExamPaper) => void;
  onNext: () => void;
  onBack: () => void;
}

export const Step3Editor: React.FC<Step3EditorProps> = ({
  paper,
  onChange,
  onNext,
  onBack,
}) => {
  const [mobileTab, setMobileTab] = useState<'cards' | 'preview'>('cards');
  const [scaleMode, setScaleMode] = useState<'fit' | number>('fit');
  const [fitScale, setFitScale] = useState<number>(0.65);
  const [showAnswerKeyInPreview, setShowAnswerKeyInPreview] = useState<boolean>(false);
  const [activeSectionId, setActiveSectionId] = useState<string>(paper.sections[0]?.id || '');
  const [pageCount, setPageCount] = useState<number>(1);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const previewContainerRef = useRef<HTMLDivElement>(null);

  const handleFitScaleChange = useCallback((nextFit: number) => {
    setFitScale((prev) => (Math.abs(prev - nextFit) > 0.005 ? nextFit : prev));
  }, []);

  const handlePageCountChange = useCallback((count: number) => {
    setPageCount(count);
    setCurrentPage((prev) => Math.min(prev, Math.max(1, count)));
  }, []);

  const jumpToPage = (targetPage: number) => {
    const clamped = Math.max(1, Math.min(pageCount, targetPage));
    setCurrentPage(clamped);
    const viewport = previewContainerRef.current?.querySelector(
      '[data-preview-viewport]'
    ) as HTMLElement | null;
    if (!viewport) return;
    if (clamped === 1) {
      viewport.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const sheetEl = viewport.querySelector(
      `[data-sheet-page="${clamped}"]`
    ) as HTMLElement | null;
    if (sheetEl) {
      const vpRect = viewport.getBoundingClientRect();
      const elRect = sheetEl.getBoundingClientRect();
      viewport.scrollTo({
        top: Math.max(0, viewport.scrollTop + (elRect.top - vpRect.top) - 10),
        behavior: 'smooth',
      });
    }
  };

  const totalAllocatedMarks = useMemo(
    () =>
      paper.sections.reduce(
        (sum, sec) =>
          sum +
          sec.questions.reduce((qSum, q) => qSum + (q.marks !== undefined ? q.marks : 0), 0),
        0
      ),
    [paper.sections]
  );

  const maxMarks = paper.template.metadata.maxMarks;
  const marksMatch = totalAllocatedMarks === maxMarks;

  const updateSections = (newSections: ExamSection[]) => {
    const newTotal = newSections.reduce(
      (sum, sec) =>
        sum +
        sec.questions.reduce((qSum, q) => qSum + (q.marks !== undefined ? q.marks : 0), 0),
      0
    );
    onChange({
      ...paper,
      sections: newSections,
      totalAllocatedMarks: newTotal,
      updatedAt: new Date().toISOString(),
    });
  };

  const addSection = () => {
    const newSec: ExamSection = {
      id: `sec_${Date.now()}`,
      title: `SECTION ${String.fromCharCode(65 + paper.sections.length)}`,
      description: 'Answer all questions.',
      questions: [],
    };
    updateSections([...paper.sections, newSec]);
    setActiveSectionId(newSec.id);
  };

  const updateSectionTitle = (secId: string, title: string, description: string) => {
    updateSections(
      paper.sections.map((s) => (s.id === secId ? { ...s, title, description } : s))
    );
  };

  const deleteSection = (secId: string) => {
    if (paper.sections.length <= 1) return;
    const updated = paper.sections.filter((s) => s.id !== secId);
    updateSections(updated);
    if (activeSectionId === secId) {
      setActiveSectionId(updated[0]?.id || '');
    }
  };

  const addQuestion = (secId: string) => {
    updateSections(
      paper.sections.map((s) => {
        if (s.id !== secId) return s;
        const nextQNum = `${s.questions.length + 1}`;
        const newQ: QuestionItem = {
          id: `q_${Date.now()}`,
          number: nextQNum,
          text: 'New question text...',
          marks: 2,
          type: 'subjective',
        };
        return { ...s, questions: [...s.questions, newQ] };
      })
    );
  };

  const updateQuestion = (secId: string, qId: string, fields: Partial<QuestionItem>) => {
    updateSections(
      paper.sections.map((s) => {
        if (s.id !== secId) return s;
        return {
          ...s,
          questions: s.questions.map((q) => (q.id === qId ? { ...q, ...fields } : q)),
        };
      })
    );
  };

  const deleteQuestion = (secId: string, qId: string) => {
    updateSections(
      paper.sections.map((s) => {
        if (s.id !== secId) return s;
        return { ...s, questions: s.questions.filter((q) => q.id !== qId) };
      })
    );
  };

  const moveQuestion = (secId: string, index: number, direction: 'up' | 'down') => {
    const targetSection = paper.sections.find((s) => s.id === secId);
    if (!targetSection) return;
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= targetSection.questions.length) return;

    const newQuestions = [...targetSection.questions];
    const [moved] = newQuestions.splice(index, 1);
    newQuestions.splice(newIndex, 0, moved);
    newQuestions.forEach((q, idx) => {
      q.number = `${idx + 1}`;
    });

    updateSections(
      paper.sections.map((s) => (s.id === secId ? { ...s, questions: newQuestions } : s))
    );
  };

  const handleImageUpload = (
    secId: string,
    qId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        updateQuestion(secId, qId, { imageUrl: event.target.result as string });
      }
    };
    reader.readAsDataURL(file);
  };

  const updateOptionText = (secId: string, qId: string, optIdx: number, text: string) => {
    const q = paper.sections.find((s) => s.id === secId)?.questions.find((i) => i.id === qId);
    if (!q?.options) return;
    const next = [...q.options];
    next[optIdx] = { ...next[optIdx], text };
    updateQuestion(secId, qId, { options: next });
  };

  const addOption = (secId: string, qId: string) => {
    const q = paper.sections.find((s) => s.id === secId)?.questions.find((i) => i.id === qId);
    if (!q) return;
    const curOpts = q.options || [];
    const nextKey = String.fromCharCode(65 + curOpts.length);
    const next = [...curOpts, { key: nextKey, text: `Option ${nextKey}` }];
    updateQuestion(secId, qId, {
      options: next,
      type: 'mcq',
      mcqLayout: next.length === 4 ? 'two-column' : 'inline',
    });
  };

  const activeScale = scaleMode === 'fit' ? fitScale : scaleMode;

  const zoomOut = () => {
    setScaleMode((prev) => {
      const cur = prev === 'fit' ? fitScale : prev;
      return Math.max(0.25, Math.round((cur - 0.15) * 100) / 100);
    });
  };

  const zoomIn = () => {
    setScaleMode((prev) => {
      const cur = prev === 'fit' ? fitScale : prev;
      return Math.min(2.5, Math.round((cur + 0.15) * 100) / 100);
    });
  };

  const activeSection =
    paper.sections.find((s) => s.id === activeSectionId) || paper.sections[0];

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3 pb-20 lg:pb-0 lg:overflow-hidden">
      {/* Compact toolbar */}
      <div className="bg-[#fffefc] rounded-lg border border-[#e0dbd1] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 flex-shrink-0">
        <div className="flex items-center justify-between sm:justify-start gap-3">
          <h1 className="font-display text-base sm:text-lg font-bold text-[#1c1917]">
            Question Editor
          </h1>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium tabular-nums border ${
              marksMatch
                ? 'bg-[#edf5f0] border-[#b7dcc6] text-[#2d6a4f]'
                : 'bg-[#fdf4ee] border-[#ecc9b5] text-[#9e3e1f]'
            }`}
          >
            {marksMatch ? (
              <Check className="w-3 h-3" />
            ) : (
              <AlertCircle className="w-3 h-3" />
            )}
            <span>
              {totalAllocatedMarks} / {maxMarks} marks
            </span>
          </span>
          <span className="text-[11px] text-[#78716c] hidden md:inline tabular-nums">
            · {pageCount} {pageCount === 1 ? 'page' : 'pages'}
          </span>
        </div>

        <div className="hidden sm:flex items-center gap-2">
          <button
            onClick={onBack}
            className="px-3 py-1.5 rounded-md border border-[#d6d0c4] bg-[#fffefc] hover:bg-[#e9e4da] text-xs font-medium text-[#44403c]"
          >
            Back
          </button>
          <button
            onClick={onNext}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#1b365d] hover:bg-[#142847] text-white text-xs font-medium"
          >
            <span>Print &amp; Export</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Mobile Edit / Preview switcher */}
      <div className="flex lg:hidden bg-[#e6e0d5] p-0.5 rounded-md flex-shrink-0">
        <button
          onClick={() => setMobileTab('cards')}
          className={`flex-1 py-1.5 rounded text-xs font-medium flex items-center justify-center gap-1.5 ${
            mobileTab === 'cards'
              ? 'bg-[#fffefc] text-[#1c1917] shadow-sm'
              : 'text-[#57534e]'
          }`}
        >
          <Edit3 className="w-3.5 h-3.5" />
          <span>Edit Questions</span>
        </button>
        <button
          onClick={() => setMobileTab('preview')}
          className={`flex-1 py-1.5 rounded text-xs font-medium flex items-center justify-center gap-1.5 ${
            mobileTab === 'preview'
              ? 'bg-[#fffefc] text-[#1c1917] shadow-sm'
              : 'text-[#57534e]'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Preview ({pageCount}p)</span>
        </button>
      </div>

      {/* Split Workspace — Desktop has two independent constrained panes: Left scrolls, Right stays fixed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-stretch lg:grid-rows-[minmax(0,1fr)] lg:flex-1 lg:min-h-0 lg:overflow-hidden">
        {/* LEFT: Independently Scrollable Question Cards (6 cols) */}
        <div
          className={`lg:col-span-6 space-y-4 min-w-0 lg:h-full lg:min-h-0 lg:overflow-y-auto overscroll-contain lg:pr-2 lg:pb-12 ${
            mobileTab === 'preview' ? 'hidden lg:block' : 'block'
          }`}
        >
          {/* Section tabs */}
          <div className="bg-white rounded-lg border border-[#e2e2dc] p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                Sections
              </span>
              <button
                onClick={addSection}
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#d4d4cc] hover:bg-[#f4f4f1] text-[11px] font-medium text-neutral-700"
              >
                <Plus className="w-3 h-3" /> Add Section
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {paper.sections.map((sec) => {
                const isActive = activeSection?.id === sec.id;
                return (
                  <button
                    key={sec.id}
                    onClick={() => setActiveSectionId(sec.id)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors border ${
                      isActive
                        ? 'bg-[#1b365d] border-[#1b365d] text-white'
                        : 'bg-[#fafaf8] border-[#e2e2dc] text-neutral-700 hover:bg-[#f0f0ec]'
                    }`}
                  >
                    {sec.title}{' '}
                    <span className={`tabular-nums ${isActive ? 'text-white/75' : 'text-neutral-400'}`}>
                      ({sec.questions.length})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {activeSection && (
            <div className="space-y-3">
              {/* Section header edit */}
              <div className="bg-white rounded-lg border border-[#e2e2dc] p-3.5 space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={activeSection.title}
                    onChange={(e) =>
                      updateSectionTitle(
                        activeSection.id,
                        e.target.value,
                        activeSection.description || ''
                      )
                    }
                    className="flex-1 text-sm font-semibold text-neutral-900 border-b border-[#d4d4cc] focus:border-[#1b365d] focus:outline-none pb-1"
                    placeholder="SECTION A"
                  />
                  {paper.sections.length > 1 && (
                    <button
                      onClick={() => deleteSection(activeSection.id)}
                      className="text-neutral-400 hover:text-red-700 p-1"
                      title="Delete section"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={activeSection.description || ''}
                  onChange={(e) =>
                    updateSectionTitle(activeSection.id, activeSection.title, e.target.value)
                  }
                  className="w-full text-xs text-neutral-600 italic border-b border-[#ecece6] focus:border-[#1b365d] focus:outline-none pb-1"
                  placeholder="Section instruction (optional)"
                />
              </div>

              {/* Question cards */}
              {activeSection.questions.map((q, qIndex) => (
                <div
                  key={q.id}
                  className="bg-white rounded-lg border border-[#e2e2dc] p-3.5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#ecece6]">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-neutral-500">Q</span>
                      <input
                        type="text"
                        value={q.number}
                        onChange={(e) =>
                          updateQuestion(activeSection.id, q.id, { number: e.target.value })
                        }
                        className="w-10 text-xs font-semibold border border-[#d4d4cc] rounded px-1.5 py-0.5 text-center tabular-nums"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] text-neutral-500">Marks</span>
                        <input
                          type="number"
                          value={q.marks ?? 0}
                          onChange={(e) =>
                            updateQuestion(activeSection.id, q.id, {
                              marks: parseInt(e.target.value, 10) || 0,
                            })
                          }
                          className="w-12 text-xs font-semibold border border-[#d4d4cc] rounded px-1.5 py-0.5 text-right tabular-nums"
                        />
                      </div>
                      <button
                        onClick={() => moveQuestion(activeSection.id, qIndex, 'up')}
                        disabled={qIndex === 0}
                        className="p-1 text-neutral-400 hover:text-neutral-900 disabled:opacity-25"
                        title="Move up"
                      >
                        <ChevronUp className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => moveQuestion(activeSection.id, qIndex, 'down')}
                        disabled={qIndex === activeSection.questions.length - 1}
                        className="p-1 text-neutral-400 hover:text-neutral-900 disabled:opacity-25"
                        title="Move down"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => deleteQuestion(activeSection.id, q.id)}
                        className="p-1 text-neutral-400 hover:text-red-700"
                        title="Delete question"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <textarea
                      value={q.text}
                      onChange={(e) =>
                        updateQuestion(activeSection.id, q.id, { text: e.target.value })
                      }
                      rows={3}
                      className="w-full text-[13px] p-2.5 rounded-md border border-[#d4d4cc] focus:outline-none focus:ring-1 focus:ring-[#1b365d] text-neutral-900"
                      placeholder="Question text (supports LaTeX like $x^2 + y^2 = r^2$)"
                    />
                    {(q.text.includes('$') || q.text.includes('\\')) && (
                      <div className="mt-1.5 px-2.5 py-1.5 bg-[#f7f7f5] rounded border border-[#e2e2dc] text-xs text-neutral-800">
                        <span className="text-[10px] font-semibold uppercase text-neutral-400 mr-2">
                          Math:
                        </span>
                        <MathRenderer text={q.text} />
                      </div>
                    )}
                  </div>

                  {/* Image & MCQ convert actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    {q.imageUrl ? (
                      <div className="relative inline-block border border-[#e2e2dc] rounded p-1 bg-white">
                        <img src={q.imageUrl} alt="Diagram" className="h-14 max-w-xs object-contain" />
                        <button
                          onClick={() => updateQuestion(activeSection.id, q.id, { imageUrl: '' })}
                          className="absolute -top-1.5 -right-1.5 bg-neutral-800 text-white rounded-full p-0.5"
                          title="Remove image"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    ) : (
                      <label className="cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#d4d4cc] bg-[#fafaf8] hover:bg-[#f0f0ec] text-[11px] font-medium text-neutral-700">
                        <ImageIcon className="w-3 h-3" />
                        Attach image
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleImageUpload(activeSection.id, q.id, e)}
                          className="hidden"
                        />
                      </label>
                    )}

                    {!q.options && (
                      <button
                        onClick={() => addOption(activeSection.id, q.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#d4d4cc] bg-white hover:bg-[#f4f4f1] text-[11px] font-medium text-neutral-700"
                      >
                        <Plus className="w-3 h-3" /> Add MCQ options
                      </button>
                    )}
                  </div>

                  {/* MCQ Options */}
                  {q.options && q.options.length > 0 && (
                    <div className="pt-2.5 border-t border-[#ecece6] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                          Options
                        </span>
                        <select
                          value={q.mcqLayout || 'two-column'}
                          onChange={(e) =>
                            updateQuestion(activeSection.id, q.id, {
                              mcqLayout: e.target.value as McqLayout,
                            })
                          }
                          className="text-[11px] border border-[#d4d4cc] rounded px-1.5 py-0.5 bg-white"
                        >
                          <option value="two-column">2 columns</option>
                          <option value="inline">Inline</option>
                          <option value="vertical">1 column</option>
                        </select>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {q.options.map((opt, optIdx) => (
                          <div key={opt.key} className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-neutral-600 w-5">
                              ({opt.key.toLowerCase()})
                            </span>
                            <input
                              type="text"
                              value={opt.text}
                              onChange={(e) =>
                                updateOptionText(activeSection.id, q.id, optIdx, e.target.value)
                              }
                              className="flex-1 min-w-0 text-xs px-2 py-1 rounded border border-[#d4d4cc]"
                            />
                          </div>
                        ))}
                      </div>
                      <button
                        onClick={() => addOption(activeSection.id, q.id)}
                        className="text-[11px] font-medium text-[#1b365d] hover:underline"
                      >
                        + Add option
                      </button>
                    </div>
                  )}

                  {/* OR choice & Answer hint */}
                  <div className="grid grid-cols-1 gap-2 pt-2 border-t border-[#ecece6]">
                    <label className="inline-flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(q.hasChoiceOr)}
                        onChange={(e) =>
                          updateQuestion(activeSection.id, q.id, {
                            hasChoiceOr: e.target.checked,
                            orQuestionText: e.target.checked ? q.orQuestionText || '' : '',
                          })
                        }
                        className="accent-[#1b365d]"
                      />
                      <span>Internal choice (OR question)</span>
                    </label>
                    {q.hasChoiceOr && (
                      <textarea
                        value={q.orQuestionText || ''}
                        onChange={(e) =>
                          updateQuestion(activeSection.id, q.id, { orQuestionText: e.target.value })
                        }
                        rows={2}
                        placeholder="Alternative question text..."
                        className="w-full text-xs p-2 rounded border border-[#d4d4cc] bg-[#fafaf8]"
                      />
                    )}
                    <input
                      type="text"
                      value={q.answerHint || ''}
                      onChange={(e) =>
                        updateQuestion(activeSection.id, q.id, { answerHint: e.target.value })
                      }
                      placeholder="Answer key / hint (optional, e.g. Ans: (c) Hydrogen)"
                      className="w-full text-xs px-2.5 py-1.5 rounded border border-[#d4d4cc] bg-[#fafaf8]"
                    />
                  </div>
                </div>
              ))}

              <button
                onClick={() => addQuestion(activeSection.id)}
                className="w-full py-2.5 rounded-lg border border-dashed border-[#c8c8bf] hover:border-[#1b365d] bg-white text-neutral-700 text-xs font-medium flex items-center justify-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Add question to {activeSection.title}
              </button>
            </div>
          )}
        </div>

        {/* RIGHT: Fixed Live Auto-Fit + Pinch-Zoomable Multi-Page A4 Preview (6 cols) */}
        <div
          ref={previewContainerRef}
          className={`lg:col-span-6 min-w-0 lg:h-full lg:min-h-0 lg:flex lg:flex-col ${
            mobileTab === 'cards' ? 'hidden lg:flex' : 'flex flex-col'
          }`}
        >
          <div className="bg-[#fffefc] rounded-lg border border-[#e0dbd1] overflow-hidden flex flex-col flex-1 min-h-0">
            {/* Preview bar */}
            <div className="px-2.5 sm:px-3 py-2 border-b border-[#e0dbd1] bg-[#f8f5ef] flex flex-wrap items-center justify-between gap-2 flex-shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#44403c] whitespace-nowrap">
                  Preview
                </span>
                {pageCount > 1 && (
                  <div className="flex items-center border border-[#d6d0c4] rounded bg-[#fffefc] text-[11px] tabular-nums">
                    <button
                      onClick={() => jumpToPage(currentPage - 1)}
                      disabled={currentPage <= 1}
                      className="p-0.5 text-[#57534e] hover:text-[#1c1917] disabled:opacity-30"
                      title="Previous page"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-1.5 text-[10px] font-medium text-[#44403c]">
                      {currentPage} / {pageCount}
                    </span>
                    <button
                      onClick={() => jumpToPage(currentPage + 1)}
                      disabled={currentPage >= pageCount}
                      className="p-0.5 text-[#57534e] hover:text-[#1c1917] disabled:opacity-30"
                      title="Next page"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setShowAnswerKeyInPreview((v) => !v)}
                  className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
                    showAnswerKeyInPreview
                      ? 'bg-[#b44c2a] border-[#b44c2a] text-white'
                      : 'bg-[#fffefc] border-[#d6d0c4] text-[#44403c] hover:bg-[#ece7dd]'
                  }`}
                >
                  {showAnswerKeyInPreview ? 'Answers On' : 'Answers'}
                </button>
                <div className="flex items-center border border-[#d6d0c4] rounded bg-[#fffefc]">
                  <button
                    onClick={zoomOut}
                    className="p-1 text-[#57534e] hover:text-[#1c1917]"
                    title="Zoom out"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setScaleMode('fit')}
                    className={`px-1.5 py-0.5 text-[10px] font-medium tabular-nums border-x border-[#e0dbd1] min-w-[40px] ${
                      scaleMode === 'fit' ? 'text-[#1b365d] font-semibold' : 'text-[#57534e]'
                    }`}
                    title="Click to fit page to panel (or pinch / Ctrl+scroll)"
                  >
                    {scaleMode === 'fit'
                      ? `Fit`
                      : `${Math.round(activeScale * 100)}%`}
                  </button>
                  <button
                    onClick={zoomIn}
                    className="p-1 text-[#57534e] hover:text-[#1c1917]"
                    title="Zoom in"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  {scaleMode !== 'fit' && (
                    <button
                      onClick={() => setScaleMode('fit')}
                      className="p-1 text-[#78716c] hover:text-[#1c1917] border-l border-[#e0dbd1]"
                      title="Reset to fit"
                    >
                      <Maximize2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Independently Scrollable & Pinch-Zoomable Preview Desk */}
            <ZoomablePreviewViewport
              scaleMode={scaleMode}
              fitScale={fitScale}
              onScaleChange={setScaleMode}
              className="drafting-desk p-3 sm:p-4 flex-1 min-h-0 h-[calc(100vh-240px)] lg:h-auto"
            >
              <A4PaperPreview
                paper={paper}
                scale={scaleMode}
                maxFitScale={0.95}
                showAnswerKey={showAnswerKeyInPreview}
                onPageCountChange={handlePageCountChange}
                onFitScaleChange={handleFitScaleChange}
              />
            </ZoomablePreviewViewport>

            {/* Subtle interaction hint footer */}
            <div className="px-3 py-1 border-t border-[#e0dbd1] bg-[#f8f5ef] text-[10px] text-[#78716c] flex items-center justify-between flex-shrink-0">
              <span>Pinch or Ctrl+Scroll here to zoom preview only</span>
              <span className="tabular-nums">{Math.round(activeScale * 100)}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile bottom action bar */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 px-3 py-2.5 bg-white border-t border-[#e2e2dc] z-40 flex items-center justify-between gap-2">
        <button
          onClick={onBack}
          className="px-3 py-2 rounded-md border border-[#d4d4cc] text-neutral-700 text-xs font-medium"
        >
          Back
        </button>
        <button
          onClick={onNext}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-md bg-[#1b365d] text-white text-xs font-medium"
        >
          <span>Print &amp; Export</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
