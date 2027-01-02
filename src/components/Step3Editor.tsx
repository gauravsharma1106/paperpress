'use client';

import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import {
  ExamPaper,
  ExamSection,
  QuestionItem,
  McqLayout,
  ElementOverride,
  AnswerSpaceStyle,
} from '@/types/exam';
import { A4PaperPreview, InlineTextPatch, SelectionInspectorPayload } from './A4PaperPreview';
import { ZoomablePreviewViewport } from './ZoomablePreviewViewport';
import { MathRenderer } from './MathRenderer';
import { QuestionBankModal } from './QuestionBankModal';
import { SaveToFolderModal } from './SaveToFolderModal';
import { addQuestionToBank, addQuestionsBatchToBank } from '@/lib/storage';
import { useAuth } from './AuthProvider';
import { pushLocalLibraryToCloud } from '@/lib/cloud-sync';
import { checkPaperHealth } from '@/lib/paper-health';
import { renumberSections } from '@/lib/set-shuffler';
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
  ZoomIn,
  ZoomOut,
  Maximize2,
  Check,
  AlertCircle,
  Undo2,
  Redo2,
  BookOpen,
  BookmarkPlus,
  Table2,
  AlignLeft,
  ListOrdered,
  Eye,
  EyeOff,
  Move,
  RotateCcw,
  SlidersHorizontal,
  PenLine,
  MousePointerClick,
  AlignCenter,
  AlignRight,
  AlignHorizontalJustifyCenter,
  AlignVerticalJustifyCenter,
  Rows3,
} from 'lucide-react';

interface Step3EditorProps {
  paper: ExamPaper;
  onChange: (updatedPaper: ExamPaper) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onNext: () => void;
  onBack: () => void;
}

export const Step3Editor: React.FC<Step3EditorProps> = ({
  paper,
  onChange,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  onNext,
  onBack,
}) => {
  const [mobilePane, setMobilePane] = useState<'split' | 'preview' | 'editor'>('split');
  const [savingToBank, setSavingToBank] = useState<boolean>(false);
  const { user, openAuthModal } = useAuth();
  const [scaleMode, setScaleMode] = useState<'fit' | number>('fit');
  const [fitScale, setFitScale] = useState<number>(0.65);
  const [showAnswerKeyInPreview, setShowAnswerKeyInPreview] = useState<boolean>(false);
  const [interactiveEdit, setInteractiveEdit] = useState<boolean>(false);
  const [multiSelectMode, setMultiSelectMode] = useState<boolean>(false);
  const [selectedLayoutCount, setSelectedLayoutCount] = useState<number>(0);
  const [selectionInspector, setSelectionInspector] = useState<SelectionInspectorPayload | null>(null);
  const [controlsDrawerOpen, setControlsDrawerOpen] = useState<boolean>(false);
  const [activeSectionId, setActiveSectionId] = useState<string>(paper.sections[0]?.id || '');
  const [pageCount, setPageCount] = useState<number>(1);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [bankOpen, setBankOpen] = useState<boolean>(false);
  const [saveFolderTarget, setSaveFolderTarget] = useState<{
    questions: QuestionItem[];
    label: string;
    singleId?: string;
  } | null>(null);
  const [healthOpen, setHealthOpen] = useState<boolean>(false);
  const [savedNoticeId, setSavedNoticeId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [bulkMarks, setBulkMarks] = useState<string>('');
  const previewContainerRef = useRef<HTMLDivElement>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2600);
  };

  // Keyboard shortcuts: Ctrl+Z / Ctrl+Y / Ctrl+B / M / G
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const inInput =
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable;
      if (inInput) return;

      if (e.ctrlKey || e.metaKey) {
        if (e.key.toLowerCase() === 'z' && !e.shiftKey && onUndo && canUndo) {
          e.preventDefault();
          onUndo();
        } else if (
          ((e.key.toLowerCase() === 'z' && e.shiftKey) || e.key.toLowerCase() === 'y') &&
          onRedo &&
          canRedo
        ) {
          e.preventDefault();
          onRedo();
        } else if (e.key.toLowerCase() === 'b') {
          e.preventDefault();
          setBankOpen((v) => !v);
        }
        return;
      }

      if (!e.altKey) {
        if (e.key.toLowerCase() === 'm') {
          setInteractiveEdit((v) => !v);
          setMultiSelectMode(false);
        } else if (e.key.toLowerCase() === 'g') {
          setInteractiveEdit(true);
          setMultiSelectMode((v) => !v);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onUndo, onRedo, canUndo, canRedo]);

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

  const allQuestions = useMemo(
    () => paper.sections.flatMap((s) => s.questions),
    [paper.sections]
  );

  const healthIssues = useMemo(() => checkPaperHealth(paper), [paper]);
  const maxMarks = paper.template.metadata.maxMarks;
  const marksMatch = totalAllocatedMarks === maxMarks;
  const overrideCount = Object.keys(paper.layoutOverrides || {}).length;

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

  const updateTemplateStyling = (fields: Partial<ExamPaper['template']['styling']>) => {
    onChange({
      ...paper,
      template: {
        ...paper.template,
        styling: { ...paper.template.styling, ...fields },
      },
      updatedAt: new Date().toISOString(),
    });
  };

  const updateTemplateMetadata = (fields: Partial<ExamPaper['template']['metadata']>) => {
    onChange({
      ...paper,
      template: {
        ...paper.template,
        metadata: { ...paper.template.metadata, ...fields },
      },
      updatedAt: new Date().toISOString(),
    });
  };

  const handleCommitOverrides = useCallback(
    (nextOverrides: Record<string, ElementOverride>) => {
      onChange({
        ...paper,
        layoutOverrides: nextOverrides,
        updatedAt: new Date().toISOString(),
      });
    },
    [paper, onChange]
  );

  const handleUpdateQuestionAnswerLines = useCallback(
    (sectionId: string, questionId: string, lines: number) => {
      updateSections(
        paper.sections.map((s) =>
          s.id === sectionId
            ? {
                ...s,
                questions: s.questions.map((q) =>
                  q.id === questionId ? { ...q, answerLines: lines } : q
                ),
              }
            : s
        )
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [paper, onChange]
  );

  const applyAnswerLinesToAll = (lines: number) => {
    onChange({
      ...paper,
      template: {
        ...paper.template,
        styling: {
          ...paper.template.styling,
          answerSpaceEnabled: lines > 0,
          answerSpaceLines: Math.max(1, lines),
        },
      },
      sections: paper.sections.map((s) => ({
        ...s,
        questions: s.questions.map((q) => ({ ...q, answerLines: undefined })),
      })),
      updatedAt: new Date().toISOString(),
    });
    showToast(`Applied ${lines} answer lines to all questions`);
  };

  const handleResetAllOverrides = () => {
    onChange({
      ...paper,
      layoutOverrides: {},
      updatedAt: new Date().toISOString(),
    });
    showToast('Reset all positions & sizes');
  };

  const handleInlineTextEdit = useCallback(
    (patch: InlineTextPatch) => {
      if (patch.type === 'institution-name') {
        onChange({
          ...paper,
          template: {
            ...paper.template,
            institution: { ...paper.template.institution, name: patch.value },
          },
          updatedAt: new Date().toISOString(),
        });
      } else if (patch.type === 'exam-title') {
        onChange({
          ...paper,
          title: patch.value,
          template: { ...paper.template, examTitle: patch.value },
          updatedAt: new Date().toISOString(),
        });
      } else if (patch.type === 'section-title' && patch.sectionId) {
        updateSections(
          paper.sections.map((s) =>
            s.id === patch.sectionId ? { ...s, title: patch.value } : s
          )
        );
      } else if (patch.type === 'question-text' && patch.sectionId && patch.questionId) {
        updateSections(
          paper.sections.map((s) =>
            s.id === patch.sectionId
              ? {
                  ...s,
                  questions: s.questions.map((q) =>
                    q.id === patch.questionId ? { ...q, text: patch.value } : q
                  ),
                }
              : s
          )
        );
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [paper, onChange]
  );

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

  const updateSectionFields = (secId: string, fields: Partial<ExamSection>) => {
    updateSections(
      paper.sections.map((s) => (s.id === secId ? { ...s, ...fields } : s))
    );
  };

  const deleteSection = (secId: string) => {
    if (paper.sections.length <= 1) {
      // Even when only 1 section exists, allow clearing & hiding its title completely!
      updateSectionFields(secId, { title: '', description: '', hideTitle: true });
      showToast('Section header hidden from paper');
      return;
    }
    const target = paper.sections.find((s) => s.id === secId);
    const updated = paper.sections.filter((s) => s.id !== secId);
    // Keep any questions from deleted section by moving them into first remaining section if user wants, or delete cleanly
    if (target && target.questions.length > 0) {
      const keepQuestions = confirm(
        `Delete "${target.title || 'this section'}"?\n\nClick OK to remove the section header AND keep its ${target.questions.length} question(s) in "${updated[0].title || 'the remaining section'}".\nClick Cancel to abort.`
      );
      if (!keepQuestions) return;
      updated[0] = {
        ...updated[0],
        questions: [...updated[0].questions, ...target.questions],
      };
    }
    updateSections(updated);
    if (activeSectionId === secId) {
      setActiveSectionId(updated[0]?.id || '');
    }
    showToast('Section deleted');
  };

  const applyBulkMarks = (secId: string) => {
    const m = parseInt(bulkMarks, 10);
    if (isNaN(m) || m < 0) return;
    updateSections(
      paper.sections.map((s) =>
        s.id === secId
          ? { ...s, questions: s.questions.map((q) => ({ ...q, marks: m })) }
          : s
      )
    );
    setBulkMarks('');
  };

  const applyRenumber = (mode: 'continuous' | 'per-section') => {
    updateSections(renumberSections(paper.sections, mode));
  };

  const addQuestion = (secId: string, preset?: 'assertion-reason') => {
    updateSections(
      paper.sections.map((s) => {
        if (s.id !== secId) return s;
        const nextQNum = `${s.questions.length + 1}`;
        const newQ: QuestionItem =
          preset === 'assertion-reason'
            ? {
                id: `q_${Date.now()}`,
                number: nextQNum,
                text: 'Assertion (A): [State assertion here]\nReason (R): [State reason here]',
                marks: 1,
                type: 'mcq',
                mcqLayout: 'vertical',
                options: [
                  { key: 'A', text: 'Both A and R are true, and R is the correct explanation of A.' },
                  { key: 'B', text: 'Both A and R are true, but R is not the correct explanation of A.' },
                  { key: 'C', text: 'A is true, but R is false.' },
                  { key: 'D', text: 'A is false, but R is true.' },
                ],
              }
            : {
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

  const insertQuestionFromBank = (q: QuestionItem) => {
    const targetId = activeSectionId || paper.sections[0]?.id;
    updateSections(
      paper.sections.map((s) =>
        s.id === targetId
          ? {
              ...s,
              questions: [...s.questions, { ...q, number: `${s.questions.length + 1}` }],
            }
          : s
      )
    );
  };

  const saveQuestionToBank = (q: QuestionItem) => {
    setSaveFolderTarget({
      questions: [q],
      label: `Save Q${q.number} to Question Bank`,
      singleId: q.id,
    });
  };

  const handleSaveAllToBank = (qs: QuestionItem[] = allQuestions, scopeLabel = 'paper') => {
    if (qs.length === 0) {
      showToast('No questions to save');
      return;
    }
    setSaveFolderTarget({
      questions: qs,
      label: `Save ${qs.length} question${qs.length > 1 ? 's' : ''} (${scopeLabel})`,
    });
  };

  const handleConfirmSaveToFolder = async (folderId: string | null, pathLabel: string) => {
    if (!saveFolderTarget) return;
    setSavingToBank(true);
    let savedAny = false;
    try {
      if (saveFolderTarget.singleId && saveFolderTarget.questions.length === 1) {
        const q = saveFolderTarget.questions[0];
        const res = addQuestionToBank(q, {
          subject: paper.template.metadata.subject,
          gradeClass: paper.template.metadata.gradeClass,
          chapter: q.chapter || pathLabel,
          difficulty: q.difficulty || 'medium',
          folderId,
        });
        if (res.duplicate) {
          showToast(`Duplicate blocked — Q${q.number} already exists in "${res.existingFolderLabel}"`);
        } else {
          savedAny = true;
          setSavedNoticeId(saveFolderTarget.singleId);
          setTimeout(() => setSavedNoticeId(null), 1600);
          showToast(`Saved Q${q.number} → ${pathLabel}`);
        }
      } else {
        const { addedCount, skippedCount } = addQuestionsBatchToBank(
          saveFolderTarget.questions,
          {
            subject: paper.template.metadata.subject,
            gradeClass: paper.template.metadata.gradeClass,
            difficulty: 'medium',
            folderId,
          }
        );
        if (addedCount > 0) {
          savedAny = true;
          showToast(
            `Saved ${addedCount} question${addedCount > 1 ? 's' : ''} → ${pathLabel}${
              skippedCount > 0 ? ` (${skippedCount} duplicate${skippedCount > 1 ? 's' : ''} skipped)` : ''
            }`
          );
        } else {
          showToast(`Blocked: all ${skippedCount} question(s) already exist in Question Bank`);
        }
      }

      if (savedAny) {
        if (user) {
          await pushLocalLibraryToCloud(user.id).catch(() => {});
          showToast(`Synced to cloud → ${pathLabel}`);
        } else {
          openAuthModal('Saved to this device! Sign in optionally to back up your Question Bank to the cloud.');
        }
      }
    } finally {
      setSavingToBank(false);
      setSaveFolderTarget(null);
    }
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

  const toggleTable = (secId: string, q: QuestionItem) => {
    if (q.table) {
      updateQuestion(secId, q.id, { table: undefined });
    } else {
      updateQuestion(secId, q.id, {
        table: {
          headers: ['Column A', 'Column B'],
          rows: [
            ['1. Item A', '(i) Match 1'],
            ['2. Item B', '(ii) Match 2'],
            ['3. Item C', '(iii) Match 3'],
          ],
        },
      });
    }
  };

  const updateTableCell = (
    secId: string,
    q: QuestionItem,
    rowIdx: number | 'header',
    colIdx: number,
    value: string
  ) => {
    if (!q.table) return;
    if (rowIdx === 'header') {
      const headers = [...q.table.headers];
      headers[colIdx] = value;
      updateQuestion(secId, q.id, { table: { ...q.table, headers } });
    } else {
      const rows = q.table.rows.map((r, ri) =>
        ri === rowIdx ? r.map((c, ci) => (ci === colIdx ? value : c)) : r
      );
      updateQuestion(secId, q.id, { table: { ...q.table, rows } });
    }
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
  const answerSpaceEnabled = Boolean(paper.template.styling.answerSpaceEnabled);
  const answerSpaceLines = paper.template.styling.answerSpaceLines ?? 3;
  const answerSpaceStyle = paper.template.styling.answerSpaceStyle || 'lines';

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-1.5 sm:gap-2.5 overflow-hidden">
      {/* Compact single-row scrollable toolbar on mobile */}
      <div className="bg-[#fffefc] rounded-lg border border-[#e0dbd1] px-2.5 sm:px-3 py-1.5 sm:py-2 flex items-center justify-between gap-2 flex-shrink-0 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 sm:gap-2 flex-nowrap">
          <h1 className="hidden sm:block font-display text-base sm:text-lg font-bold text-[#1c1917] whitespace-nowrap">
            Question Editor
          </h1>
          <button
            onClick={() => setHealthOpen((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium tabular-nums border ${
              marksMatch && healthIssues.length === 0
                ? 'bg-[#edf5f0] border-[#b7dcc6] text-[#2d6a4f]'
                : 'bg-[#fdf4ee] border-[#ecc9b5] text-[#9e3e1f]'
            }`}
            title="Paper health check"
          >
            {marksMatch && healthIssues.length === 0 ? (
              <Check className="w-3 h-3" />
            ) : (
              <AlertCircle className="w-3 h-3" />
            )}
            <span>
              {totalAllocatedMarks}/{maxMarks}m
              {healthIssues.length > 0 ? ` · ${healthIssues.length}` : ''}
            </span>
          </button>

          {/* Undo / Redo */}
          <div className="flex items-center border border-[#d6d0c4] rounded bg-white">
            <button
              onClick={onUndo}
              disabled={!canUndo}
              className="p-1 text-[#57534e] hover:text-[#1c1917] disabled:opacity-25"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onRedo}
              disabled={!canRedo}
              className="p-1 text-[#57534e] hover:text-[#1c1917] disabled:opacity-25 border-l border-[#e0dbd1]"
              title="Redo (Ctrl+Y)"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Question Bank + Save All */}
          <div className="inline-flex items-center rounded border border-[#d6d0c4] bg-white overflow-hidden">
            <button
              onClick={() => setBankOpen(true)}
              className="inline-flex items-center gap-1 px-2 py-1 hover:bg-[#e9e4da] text-[11px] font-medium text-[#1c1917]"
              title="Open Question Bank"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#1b365d]" />
              <span>Bank</span>
            </button>
            <button
              onClick={() => handleSaveAllToBank(allQuestions, 'paper')}
              className="inline-flex items-center gap-1 px-2 py-1 hover:bg-[#e9e4da] text-[11px] font-medium text-[#1b365d] border-l border-[#e0dbd1]"
              title="Save ALL questions in this paper to Question Bank"
            >
              <BookmarkPlus className="w-3 h-3" />
              <span className="hidden sm:inline">Save All</span>
            </button>
          </div>

          {/* One-click Answer Space toggle */}
          <button
            onClick={() =>
              updateTemplateStyling({
                answerSpaceEnabled: !answerSpaceEnabled,
                answerSpaceLines: paper.template.styling.answerSpaceLines ?? 3,
              })
            }
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
              answerSpaceEnabled
                ? 'bg-[#2d6a4f] border-[#2d6a4f] text-white'
                : 'bg-white border-[#d6d0c4] text-[#44403c] hover:bg-[#e9e4da]'
            }`}
            title="One-click toggle to add student writing space below each question"
          >
            <PenLine className="w-3 h-3" />
            <span className="hidden sm:inline">Answer Space</span>
          </button>

          {/* Paper Options (Instructions / Watermark Opacity / Spacing size) */}
          <button
            onClick={() => setControlsDrawerOpen((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
              controlsDrawerOpen
                ? 'bg-[#1c1917] border-[#1c1917] text-white'
                : 'bg-white border-[#d6d0c4] text-[#44403c] hover:bg-[#e9e4da]'
            }`}
            title="Paper options: Instructions, Watermark Opacity, Answer Spacing"
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span className="hidden sm:inline">Options</span>
          </button>
        </div>

        <div className="hidden sm:flex items-center gap-2">
          <button
            onClick={() => applyRenumber('continuous')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#d6d0c4] bg-white hover:bg-[#e9e4da] text-[11px] font-medium text-[#44403c]"
            title="Renumber all questions continuously"
          >
            <ListOrdered className="w-3.5 h-3.5" />
            <span>Renumber</span>
          </button>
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

      {/* Toast confirmation */}
      {toastMsg && (
        <div className="bg-[#1c1917] text-white rounded-md px-3.5 py-1.5 text-xs font-medium flex-shrink-0 flex items-center gap-2 self-start">
          <Check className="w-3.5 h-3.5 text-[#6ee7b7]" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Paper Options Strip: Instructions tick + Watermark opacity + Answer space sizing */}
      {controlsDrawerOpen && (
        <div className="bg-[#fffefc] rounded-lg border border-[#e0dbd1] px-3.5 py-3 flex-shrink-0 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {/* 1. General Instructions Checkbox */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#78716c] block">
              General Instructions
            </span>
            <label className="inline-flex items-center gap-2 cursor-pointer text-[#1c1917] font-medium">
              <input
                type="checkbox"
                checked={Boolean(paper.template.metadata.showInstructions)}
                onChange={(e) =>
                  updateTemplateMetadata({ showInstructions: e.target.checked })
                }
                className="w-4 h-4 accent-[#1b365d]"
              />
              <span>Show General Instructions on paper</span>
            </label>
          </div>

          {/* 2. Watermark Text & Live Opacity Slider */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[#78716c]">
              <span>Watermark &amp; Opacity</span>
              <span className="tabular-nums text-[#1c1917]">
                {Math.round((paper.template.styling.watermarkOpacity ?? 0.08) * 100)}%
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={paper.template.styling.watermarkText || ''}
                onChange={(e) => updateTemplateStyling({ watermarkText: e.target.value })}
                placeholder="Watermark text..."
                className="w-32 px-2 py-1 rounded border border-[#d6d0c4] text-xs bg-white"
              />
              <input
                type="range"
                min="0"
                max="0.3"
                step="0.01"
                value={paper.template.styling.watermarkOpacity ?? 0.08}
                onChange={(e) =>
                  updateTemplateStyling({ watermarkOpacity: parseFloat(e.target.value) })
                }
                className="flex-1 accent-[#1b365d]"
                title="Adjust watermark opacity"
              />
            </div>
          </div>

          {/* 3. Answer Space Adjustment */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[#78716c]">
              <span>Answer Space ({answerSpaceEnabled ? 'ON' : 'OFF'})</span>
              <span className="tabular-nums text-[#2d6a4f]">{answerSpaceLines} lines</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min="1"
                max="12"
                step="1"
                value={answerSpaceLines}
                onChange={(e) =>
                  updateTemplateStyling({
                    answerSpaceEnabled: true,
                    answerSpaceLines: parseInt(e.target.value, 10),
                  })
                }
                className="flex-1 accent-[#2d6a4f]"
              />
              <select
                value={answerSpaceStyle}
                onChange={(e) =>
                  updateTemplateStyling({
                    answerSpaceEnabled: true,
                    answerSpaceStyle: e.target.value as AnswerSpaceStyle,
                  })
                }
                className="px-2 py-1 rounded border border-[#d6d0c4] text-[11px] bg-white"
              >
                <option value="lines">Lines</option>
                <option value="blank">Blank Box</option>
                <option value="grid">Grid</option>
              </select>
              <button
                type="button"
                onClick={() => applyAnswerLinesToAll(answerSpaceLines)}
                className="px-2 py-1 rounded border border-[#2d6a4f] text-[#2d6a4f] hover:bg-[#2d6a4f] hover:text-white text-[10.5px] font-medium whitespace-nowrap"
                title="Reset any custom per-question lines and apply this spacing to ALL questions"
              >
                Apply All
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Paper health popover */}
      {healthOpen && healthIssues.length > 0 && (
        <div className="bg-[#fdf4ee] border border-[#ecc9b5] rounded-lg px-3.5 py-2 text-xs text-[#7c2d12] flex items-start justify-between gap-3 flex-shrink-0">
          <ul className="list-disc list-inside space-y-0.5">
            {healthIssues.map((iss) => (
              <li key={iss.id}>{iss.message}</li>
            ))}
          </ul>
          <button onClick={() => setHealthOpen(false)} className="text-[#9e3e1f] hover:text-[#1c1917]">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Unified Live Split Workspace:
          - Mobile (< lg): TOP live preview + BOTTOM scrollable editor.
            Touching the preview shrinks the bottom editor down automatically;
            tapping the shrunk bottom bar expands it right back to half-screen!
          - Desktop (lg+): Side-by-side independently scrollable panes. */}
      <div className="flex flex-col-reverse lg:grid lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)] gap-0 lg:gap-5 items-stretch flex-1 min-h-0 overflow-hidden">
        {/* EDITOR PANE (Bottom on mobile, Left on desktop) */}
        <div
          className={`lg:col-span-6 min-w-0 min-h-0 flex flex-col transition-[height,flex-basis] duration-200 ease-out lg:h-full lg:overflow-hidden ${
            mobilePane === 'preview'
              ? 'h-[50px] flex-shrink-0 overflow-hidden pb-safe bg-[#fffefc] border border-[#dcd6ca] rounded-t-xl shadow-[0_-6px_20px_-8px_rgba(28,25,23,0.18)] lg:bg-transparent lg:border-0 lg:rounded-none lg:shadow-none'
              : mobilePane === 'editor'
              ? 'h-[72%] flex-shrink-0 bg-[#fffefc] border border-[#dcd6ca] rounded-t-xl shadow-[0_-6px_20px_-8px_rgba(28,25,23,0.15)] lg:bg-transparent lg:border-0 lg:rounded-none lg:shadow-none'
              : 'h-[46%] flex-shrink-0 bg-[#fffefc] border border-[#dcd6ca] rounded-t-xl shadow-[0_-6px_20px_-8px_rgba(28,25,23,0.15)] lg:bg-transparent lg:border-0 lg:rounded-none lg:shadow-none'
          }`}
        >
          {/* Mobile Grabber / Toggle Bar (always visible on mobile!) */}
          <div
            onClick={() => {
              if (mobilePane === 'preview') setMobilePane('split');
            }}
            className={`lg:hidden flex items-center justify-between gap-2 px-3 flex-shrink-0 border-b border-[#ece7dd] bg-[#f8f5ef] rounded-t-xl ${
              mobilePane === 'preview' ? 'h-[50px] cursor-pointer active:bg-[#ece7dd]' : 'h-9'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-7 h-1 rounded-full bg-[#c7c0b2] flex-shrink-0" />
              <span className="text-[11px] font-semibold text-[#1c1917] truncate">
                {mobilePane === 'preview'
                  ? `Tap to edit questions (${allQuestions.length}Q)`
                  : 'Questions'}
              </span>
            </div>

            <div
              className="flex items-center gap-1 flex-shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              {mobilePane === 'preview' ? (
                <>
                  <button
                    type="button"
                    onClick={() => setMobilePane('split')}
                    className="px-2.5 py-1 rounded bg-[#1b365d] text-white text-[10.5px] font-semibold"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={onNext}
                    className="px-2.5 py-1 rounded border border-[#d6d0c4] bg-white text-[#1c1917] text-[10.5px] font-semibold"
                  >
                    Export →
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setMobilePane('preview')}
                    className="px-2 py-0.5 rounded text-[10px] font-medium border border-[#d6d0c4] bg-white text-[#44403c]"
                  >
                    Full Preview
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setMobilePane((p) => (p === 'editor' ? 'split' : 'editor'))
                    }
                    className={`px-2 py-0.5 rounded text-[10px] font-medium border ${
                      mobilePane === 'editor'
                        ? 'bg-[#1b365d] border-[#1b365d] text-white'
                        : 'border-[#d6d0c4] bg-white text-[#44403c]'
                    }`}
                  >
                    {mobilePane === 'editor' ? 'Split' : 'Expand'}
                  </button>
                </>
              )}
            </div>
          </div>

          <div
            className={`flex-1 min-h-0 overflow-y-auto overscroll-contain scroll-touch space-y-3 p-2.5 sm:p-3 lg:p-0 lg:pr-2 lg:pb-12 ${
              mobilePane === 'preview' ? 'hidden lg:block' : 'block'
            }`}
          >
          {/* Section tabs */}
          <div className="bg-[#fffefc] rounded-lg border border-[#e0dbd1] p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#78716c]">
                Sections
              </span>
              <button
                onClick={addSection}
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#d6d0c4] hover:bg-[#e9e4da] text-[11px] font-medium text-[#44403c]"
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
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors border inline-flex items-center gap-1.5 ${
                      isActive
                        ? 'bg-[#1b365d] border-[#1b365d] text-white'
                        : 'bg-[#faf8f4] border-[#e0dbd1] text-[#44403c] hover:bg-[#e9e4da]'
                    }`}
                  >
                    {sec.hideTitle && <EyeOff className="w-3 h-3 opacity-70" />}
                    <span>{sec.title || 'Untitled Section'}</span>
                    <span className={`tabular-nums ${isActive ? 'text-white/75' : 'text-[#a8a29e]'}`}>
                      ({sec.questions.length})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {activeSection && (
            <div className="space-y-3">
              {/* Section header edit + Hide on Paper + Delete + Bulk Marks */}
              <div className="bg-[#fffefc] rounded-lg border border-[#e0dbd1] p-3.5 space-y-2.5">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={activeSection.title}
                    onChange={(e) =>
                      updateSectionFields(activeSection.id, { title: e.target.value })
                    }
                    className={`flex-1 text-sm font-semibold border-b border-[#d6d0c4] focus:border-[#1b365d] focus:outline-none pb-1 ${
                      activeSection.hideTitle ? 'text-[#a8a29e] line-through' : 'text-[#1c1917]'
                    }`}
                    placeholder="Section heading (leave blank to omit)"
                  />
                  <button
                    onClick={() =>
                      updateSectionFields(activeSection.id, {
                        hideTitle: !activeSection.hideTitle,
                      })
                    }
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-medium ${
                      activeSection.hideTitle
                        ? 'bg-[#fdf4ee] border-[#ecc9b5] text-[#9e3e1f]'
                        : 'bg-white border-[#d6d0c4] text-[#44403c] hover:bg-[#e9e4da]'
                    }`}
                    title={
                      activeSection.hideTitle
                        ? 'Section title is hidden on paper — click to show'
                        : 'Hide section title on paper (keeps section in editor)'
                    }
                  >
                    {activeSection.hideTitle ? (
                      <>
                        <EyeOff className="w-3 h-3" /> Hidden
                      </>
                    ) : (
                      <>
                        <Eye className="w-3 h-3" /> Visible
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => deleteSection(activeSection.id)}
                    className="text-[#a8a29e] hover:text-red-700 p-1"
                    title="Delete section heading"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  value={activeSection.description || ''}
                  onChange={(e) =>
                    updateSectionFields(activeSection.id, { description: e.target.value })
                  }
                  className="w-full text-xs text-[#57534e] italic border-b border-[#ece7dd] focus:border-[#1b365d] focus:outline-none pb-1"
                  placeholder="Section instruction (optional)"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[#78716c]">Bulk marks:</span>
                    <input
                      type="number"
                      min={0}
                      value={bulkMarks}
                      onChange={(e) => setBulkMarks(e.target.value)}
                      placeholder="2"
                      className="w-12 px-1.5 py-0.5 rounded border border-[#d6d0c4] tabular-nums"
                    />
                    <button
                      onClick={() => applyBulkMarks(activeSection.id)}
                      className="px-2 py-0.5 rounded border border-[#d6d0c4] bg-[#faf8f4] hover:bg-[#e9e4da] font-medium text-[#1c1917]"
                    >
                      Apply
                    </button>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() =>
                        handleSaveAllToBank(
                          activeSection.questions,
                          activeSection.title || 'section'
                        )
                      }
                      className="text-[#1b365d] hover:underline font-medium"
                    >
                      Save section to bank
                    </button>
                    <button
                      onClick={() => applyRenumber('per-section')}
                      className="text-[#57534e] hover:underline font-medium"
                    >
                      Restart Q#
                    </button>
                  </div>
                </div>
              </div>

              {/* Question cards */}
              {activeSection.questions.map((q, qIndex) => (
                <div
                  key={q.id}
                  className="bg-[#fffefc] rounded-lg border border-[#e0dbd1] p-3.5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#ece7dd]">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#78716c]">Q</span>
                      <input
                        type="text"
                        value={q.number}
                        onChange={(e) =>
                          updateQuestion(activeSection.id, q.id, { number: e.target.value })
                        }
                        className="w-10 text-xs font-semibold border border-[#d6d0c4] rounded px-1.5 py-0.5 text-center tabular-nums"
                      />
                    </div>

                    <div className="flex items-center gap-1.5">
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] text-[#78716c]">Marks</span>
                        <input
                          type="number"
                          value={q.marks ?? 0}
                          onChange={(e) =>
                            updateQuestion(activeSection.id, q.id, {
                              marks: parseInt(e.target.value, 10) || 0,
                            })
                          }
                          className="w-12 text-xs font-semibold border border-[#d6d0c4] rounded px-1.5 py-0.5 text-right tabular-nums"
                        />
                      </div>
                      <button
                        onClick={() => saveQuestionToBank(q)}
                        className="p-1 text-[#78716c] hover:text-[#1b365d]"
                        title="Save to Question Bank"
                      >
                        {savedNoticeId === q.id ? (
                          <Check className="w-3.5 h-3.5 text-[#2d6a4f]" />
                        ) : (
                          <BookmarkPlus className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        onClick={() => moveQuestion(activeSection.id, qIndex, 'up')}
                        disabled={qIndex === 0}
                        className="p-1 text-[#a8a29e] hover:text-[#1c1917] disabled:opacity-25"
                        title="Move up"
                      >
                        <ChevronUp className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => moveQuestion(activeSection.id, qIndex, 'down')}
                        disabled={qIndex === activeSection.questions.length - 1}
                        className="p-1 text-[#a8a29e] hover:text-[#1c1917] disabled:opacity-25"
                        title="Move down"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => deleteQuestion(activeSection.id, q.id)}
                        className="p-1 text-[#a8a29e] hover:text-red-700"
                        title="Delete question"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {q.passage !== undefined && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[#78716c]">
                        <span>Passage / Context</span>
                        <button
                          onClick={() => updateQuestion(activeSection.id, q.id, { passage: undefined })}
                          className="text-red-700 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                      <textarea
                        value={q.passage}
                        onChange={(e) =>
                          updateQuestion(activeSection.id, q.id, { passage: e.target.value })
                        }
                        rows={2}
                        className="w-full text-xs p-2 rounded border border-[#d6d0c4] bg-[#faf8f4]"
                        placeholder="Paste comprehension passage or case study..."
                      />
                    </div>
                  )}

                  <div>
                    <textarea
                      value={q.text}
                      onChange={(e) =>
                        updateQuestion(activeSection.id, q.id, { text: e.target.value })
                      }
                      rows={3}
                      className="w-full text-[13px] p-2.5 rounded-md border border-[#d6d0c4] focus:outline-none focus:ring-1 focus:ring-[#1b365d] text-[#1c1917]"
                      placeholder="Question text (supports LaTeX like $x^2 + y^2 = r^2$)"
                    />
                    {(q.text.includes('$') || q.text.includes('\\')) && (
                      <div className="mt-1.5 px-2.5 py-1.5 bg-[#f8f5ef] rounded border border-[#e0dbd1] text-xs text-[#1c1917]">
                        <span className="text-[10px] font-semibold uppercase text-[#78716c] mr-2">
                          Math:
                        </span>
                        <MathRenderer text={q.text} />
                      </div>
                    )}
                  </div>

                  {q.table && (
                    <div className="border border-[#e0dbd1] rounded p-2 bg-[#faf8f4] space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[#78716c]">
                        <span>Table / Match the Following</span>
                        <button
                          onClick={() => updateQuestion(activeSection.id, q.id, { table: undefined })}
                          className="text-red-700 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs border-collapse">
                          <thead>
                            <tr>
                              {q.table.headers.map((h, ci) => (
                                <th key={ci} className="p-0.5">
                                  <input
                                    value={h}
                                    onChange={(e) =>
                                      updateTableCell(activeSection.id, q, 'header', ci, e.target.value)
                                    }
                                    className="w-full px-1.5 py-1 border border-[#d6d0c4] rounded bg-white font-semibold"
                                  />
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {q.table.rows.map((row, ri) => (
                              <tr key={ri}>
                                {row.map((cell, ci) => (
                                  <td key={ci} className="p-0.5">
                                    <input
                                      value={cell}
                                      onChange={(e) =>
                                        updateTableCell(activeSection.id, q, ri, ci, e.target.value)
                                      }
                                      className="w-full px-1.5 py-1 border border-[#d6d0c4] rounded bg-white"
                                    />
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <button
                        onClick={() =>
                          updateQuestion(activeSection.id, q.id, {
                            table: {
                              ...q.table!,
                              rows: [...q.table!.rows, q.table!.headers.map(() => '')],
                            },
                          })
                        }
                        className="text-[11px] font-medium text-[#1b365d] hover:underline"
                      >
                        + Add row
                      </button>
                    </div>
                  )}

                  {/* Rich element strip + Per-question Answer Lines */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {q.imageUrl ? (
                        <div className="relative inline-block border border-[#e0dbd1] rounded p-1 bg-white">
                          <img src={q.imageUrl} alt="Diagram" className="h-14 max-w-xs object-contain" />
                          <button
                            onClick={() => updateQuestion(activeSection.id, q.id, { imageUrl: '' })}
                            className="absolute -top-1.5 -right-1.5 bg-[#1c1917] text-white rounded-full p-0.5"
                            title="Remove image"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      ) : (
                        <label className="cursor-pointer inline-flex items-center gap-1 px-2 py-1 rounded border border-[#d6d0c4] bg-[#faf8f4] hover:bg-[#e9e4da] text-[11px] font-medium text-[#44403c]">
                          <ImageIcon className="w-3 h-3" />
                          Image
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleImageUpload(activeSection.id, q.id, e)}
                            className="hidden"
                          />
                        </label>
                      )}

                      <button
                        onClick={() =>
                          updateQuestion(activeSection.id, q.id, {
                            passage: q.passage === undefined ? '' : undefined,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#d6d0c4] bg-white hover:bg-[#e9e4da] text-[11px] font-medium text-[#44403c]"
                      >
                        <AlignLeft className="w-3 h-3" /> Passage
                      </button>

                      <button
                        onClick={() => toggleTable(activeSection.id, q)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#d6d0c4] bg-white hover:bg-[#e9e4da] text-[11px] font-medium text-[#44403c]"
                      >
                        <Table2 className="w-3 h-3" /> Table
                      </button>

                      {!q.options && (
                        <button
                          onClick={() => addOption(activeSection.id, q.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#d6d0c4] bg-white hover:bg-[#e9e4da] text-[11px] font-medium text-[#44403c]"
                        >
                          <Plus className="w-3 h-3" /> MCQ
                        </button>
                      )}
                    </div>

                    {(() => {
                      const effectiveLines =
                        q.answerLines !== undefined
                          ? q.answerLines
                          : answerSpaceEnabled
                          ? answerSpaceLines
                          : 0;
                      const isCustom = q.answerLines !== undefined;
                      return (
                        <div className="inline-flex items-center gap-1.5 text-[11px] bg-[#f8f5ef] border border-[#e0dbd1] rounded-md px-2 py-1">
                          <span className="text-[#57534e] font-medium">Ans lines:</span>
                          <button
                            type="button"
                            onClick={() =>
                              updateQuestion(activeSection.id, q.id, {
                                answerLines: Math.max(0, effectiveLines - 1),
                              })
                            }
                            className="w-5 h-5 rounded bg-white border border-[#d6d0c4] hover:bg-[#e9e4da] font-bold text-[#1c1917] leading-none flex items-center justify-center"
                            title="Decrease answer spacing for this question"
                          >
                            −
                          </button>
                          <span
                            className={`w-5 text-center font-bold tabular-nums ${
                              effectiveLines > 0 ? 'text-[#2d6a4f]' : 'text-[#a8a29e]'
                            }`}
                          >
                            {effectiveLines}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateQuestion(activeSection.id, q.id, {
                                answerLines: Math.min(16, effectiveLines + 1),
                              })
                            }
                            className="w-5 h-5 rounded bg-white border border-[#d6d0c4] hover:bg-[#e9e4da] font-bold text-[#1c1917] leading-none flex items-center justify-center"
                            title="Increase answer spacing for this question"
                          >
                            +
                          </button>
                          {isCustom && (
                            <button
                              type="button"
                              onClick={() =>
                                updateQuestion(activeSection.id, q.id, { answerLines: undefined })
                              }
                              className="text-[10px] text-[#1b365d] hover:underline ml-0.5"
                              title="Reset to paper default spacing"
                            >
                              auto
                            </button>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {q.options && q.options.length > 0 && (
                    <div className="pt-2.5 border-t border-[#ece7dd] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#78716c]">
                          Options
                        </span>
                        <select
                          value={q.mcqLayout || 'two-column'}
                          onChange={(e) =>
                            updateQuestion(activeSection.id, q.id, {
                              mcqLayout: e.target.value as McqLayout,
                            })
                          }
                          className="text-[11px] border border-[#d6d0c4] rounded px-1.5 py-0.5 bg-white"
                        >
                          <option value="two-column">2 columns</option>
                          <option value="inline">Inline</option>
                          <option value="vertical">1 column</option>
                        </select>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {q.options.map((opt, optIdx) => (
                          <div key={opt.key} className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-[#57534e] w-5">
                              ({opt.key.toLowerCase()})
                            </span>
                            <input
                              type="text"
                              value={opt.text}
                              onChange={(e) =>
                                updateOptionText(activeSection.id, q.id, optIdx, e.target.value)
                              }
                              className="flex-1 min-w-0 text-xs px-2 py-1 rounded border border-[#d6d0c4]"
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

                  <div className="grid grid-cols-1 gap-2 pt-2 border-t border-[#ece7dd]">
                    <label className="inline-flex items-center gap-2 text-xs text-[#44403c] cursor-pointer">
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
                        className="w-full text-xs p-2 rounded border border-[#d6d0c4] bg-[#faf8f4]"
                      />
                    )}
                    <input
                      type="text"
                      value={q.answerHint || ''}
                      onChange={(e) =>
                        updateQuestion(activeSection.id, q.id, { answerHint: e.target.value })
                      }
                      placeholder="Answer key / hint (e.g. (c) Hydrogen)"
                      className="w-full text-xs px-2.5 py-1.5 rounded border border-[#d6d0c4] bg-[#faf8f4]"
                    />
                  </div>
                </div>
              ))}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  onClick={() => addQuestion(activeSection.id)}
                  className="py-2.5 rounded-lg border border-dashed border-[#c7c0b2] hover:border-[#1b365d] bg-[#fffefc] text-[#44403c] text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> Add question
                </button>
                <button
                  onClick={() => addQuestion(activeSection.id, 'assertion-reason')}
                  className="py-2.5 rounded-lg border border-dashed border-[#c7c0b2] hover:border-[#b44c2a] bg-[#fffefc] text-[#44403c] text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> Assertion–Reason
                </button>
              </div>
              <div className="lg:hidden flex items-center gap-2 pt-2 pb-safe">
                <button
                  onClick={onBack}
                  className="px-3 py-2 rounded-md border border-[#d6d0c4] bg-white text-[#44403c] text-xs font-medium"
                >
                  Back
                </button>
                <button
                  onClick={onNext}
                  className="flex-1 py-2 rounded-md bg-[#1b365d] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <span>Print &amp; Export</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
          </div>
        </div>

        {/* PREVIEW PANE (Top on mobile, Right on desktop) */}
        <div
          ref={previewContainerRef}
          className="lg:col-span-6 min-w-0 flex-1 min-h-0 flex flex-col mb-1.5 lg:mb-0 lg:h-full"
        >
          <div className="bg-[#fffefc] rounded-lg border border-[#e0dbd1] overflow-hidden flex flex-col flex-1 min-h-0">
            <div className="px-2 sm:px-3 py-1.5 sm:py-2 border-b border-[#e0dbd1] bg-[#f8f5ef] flex items-center justify-between gap-1.5 flex-shrink-0 overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-1.5 flex-nowrap">
                <button
                  onClick={() => {
                    setInteractiveEdit((v) => !v);
                    setMultiSelectMode(false);
                  }}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
                    interactiveEdit
                      ? 'bg-[#1b365d] border-[#1b365d] text-white'
                      : 'bg-[#fffefc] border-[#d6d0c4] text-[#1c1917] hover:bg-[#ece7dd]'
                  }`}
                  title="Drag, resize, align, or edit text directly on the live preview"
                >
                  <Move className="w-3 h-3" />
                  <span>{interactiveEdit ? 'Editing' : 'Move / Edit'}</span>
                </button>

                {interactiveEdit && (
                  <>
                    {/* Dedicated Undo / Redo right inside Layout Edit Toolbar */}
                    <div className="flex items-center border border-[#d6d0c4] rounded bg-white">
                      <button
                        onClick={onUndo}
                        disabled={!canUndo}
                        className="p-1 text-[#57534e] hover:text-[#1c1917] disabled:opacity-25"
                        title="Undo layout change (Ctrl+Z)"
                      >
                        <Undo2 className="w-3 h-3" />
                      </button>
                      <button
                        onClick={onRedo}
                        disabled={!canRedo}
                        className="p-1 text-[#57534e] hover:text-[#1c1917] disabled:opacity-25 border-l border-[#e0dbd1]"
                        title="Redo layout change (Ctrl+Y)"
                      >
                        <Redo2 className="w-3 h-3" />
                      </button>
                    </div>

                    <button
                      onClick={() => setMultiSelectMode((v) => !v)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[10.5px] font-medium border transition-colors ${
                        multiSelectMode
                          ? 'bg-[#b44c2a] border-[#b44c2a] text-white'
                          : 'bg-white border-[#d6d0c4] text-[#44403c] hover:bg-[#ece7dd]'
                      }`}
                      title="Toggle Multi-Select (or hold Shift + Click) to move/resize multiple elements together"
                    >
                      <MousePointerClick className="w-3 h-3" />
                      <span>
                        Multi{selectedLayoutCount > 1 ? ` (${selectedLayoutCount})` : ''}
                      </span>
                    </button>
                  </>
                )}

                {overrideCount > 0 && (
                  <button
                    onClick={handleResetAllOverrides}
                    className="inline-flex items-center gap-1 px-1.5 py-1 rounded text-[10px] font-medium border border-[#d6d0c4] bg-white hover:bg-red-50 hover:text-red-700 text-[#57534e]"
                    title="Reset all moved/resized positions"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset ({overrideCount})
                  </button>
                )}

                {pageCount > 1 && (
                  <div className="flex items-center border border-[#d6d0c4] rounded bg-[#fffefc] text-[11px] tabular-nums">
                    <button
                      onClick={() => jumpToPage(currentPage - 1)}
                      disabled={currentPage <= 1}
                      className="p-0.5 text-[#57534e] hover:text-[#1c1917] disabled:opacity-30"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-1.5 text-[10px] font-medium text-[#44403c]">
                      {currentPage}/{pageCount}
                    </span>
                    <button
                      onClick={() => jumpToPage(currentPage + 1)}
                      disabled={currentPage >= pageCount}
                      className="p-0.5 text-[#57534e] hover:text-[#1c1917] disabled:opacity-30"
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
                    className={`px-1.5 py-0.5 text-[10px] font-medium tabular-nums border-x border-[#e0dbd1] min-w-[38px] ${
                      scaleMode === 'fit' ? 'text-[#1b365d] font-semibold' : 'text-[#57534e]'
                    }`}
                  >
                    {scaleMode === 'fit' ? 'Fit' : `${Math.round(activeScale * 100)}%`}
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
                      title="Reset fit"
                    >
                      <Maximize2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* FULL-SIZE UNSCALED QUICK SELECTION TOOLBAR (Crisp & tappable on BOTH phones & desktop!) */}
            {interactiveEdit && selectionInspector && selectionInspector.selectedIds.length > 0 && (
              <div className="px-2 sm:px-3 py-2 bg-[#1c1917] text-white border-b border-[#2f2b28] flex items-center gap-1 overflow-x-auto no-scrollbar flex-shrink-0 shadow-md">
                {selectionInspector.selectedIds.length > 1 && (
                  <span className="px-2 py-1 rounded bg-[#b44c2a] text-[11px] font-bold whitespace-nowrap flex-shrink-0">
                    {selectionInspector.selectedIds.length} sel
                  </span>
                )}
                <button
                  type="button"
                  onClick={selectionInspector.decreaseFont}
                  className="min-h-[34px] sm:min-h-[30px] px-2.5 rounded-md bg-white/10 hover:bg-white/20 text-xs font-bold flex-shrink-0"
                  title="Decrease font size"
                >
                  A−
                </button>
                <button
                  type="button"
                  onClick={selectionInspector.increaseFont}
                  className="min-h-[34px] sm:min-h-[30px] px-2.5 rounded-md bg-white/10 hover:bg-white/20 text-xs font-bold flex-shrink-0"
                  title="Increase font size"
                >
                  A+
                </button>

                <span className="w-px h-5 bg-white/20 mx-0.5 flex-shrink-0" />

                <button
                  type="button"
                  onClick={() => selectionInspector.setAlign('left')}
                  className={`min-h-[34px] sm:min-h-[30px] px-2 rounded-md hover:bg-white/20 flex-shrink-0 ${
                    selectionInspector.textAlign === 'left' ? 'bg-[#1b365d] ring-1 ring-white/40' : 'bg-white/10'
                  }`}
                  title="Align left"
                >
                  <AlignLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => selectionInspector.setAlign('center')}
                  className={`min-h-[34px] sm:min-h-[30px] px-2 rounded-md hover:bg-white/20 flex-shrink-0 ${
                    selectionInspector.textAlign === 'center' ? 'bg-[#1b365d] ring-1 ring-white/40' : 'bg-white/10'
                  }`}
                  title="Align center"
                >
                  <AlignCenter className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => selectionInspector.setAlign('right')}
                  className={`min-h-[34px] sm:min-h-[30px] px-2 rounded-md hover:bg-white/20 flex-shrink-0 ${
                    selectionInspector.textAlign === 'right' ? 'bg-[#1b365d] ring-1 ring-white/40' : 'bg-white/10'
                  }`}
                  title="Align right"
                >
                  <AlignRight className="w-4 h-4" />
                </button>

                <span className="w-px h-5 bg-white/20 mx-0.5 flex-shrink-0" />

                <button
                  type="button"
                  onClick={selectionInspector.centerHorizontal}
                  className="min-h-[34px] sm:min-h-[30px] px-2 rounded-md bg-white/10 hover:bg-white/20 flex-shrink-0 inline-flex items-center gap-1 text-[11px] font-medium"
                  title="Center horizontally on page"
                >
                  <AlignHorizontalJustifyCenter className="w-4 h-4" />
                  <span className="hidden sm:inline">Center</span>
                </button>

                {selectionInspector.selectedIds.length >= 2 && (
                  <button
                    type="button"
                    onClick={selectionInspector.alignSameLine}
                    className="min-h-[34px] sm:min-h-[30px] px-2 rounded-md bg-white/10 hover:bg-white/20 flex-shrink-0 inline-flex items-center gap-1 text-[11px] font-medium"
                    title="Align onto same horizontal line"
                  >
                    <AlignVerticalJustifyCenter className="w-4 h-4" />
                    <span className="hidden sm:inline">Line</span>
                  </button>
                )}

                {selectionInspector.selectedIds.length >= 3 && (
                  <button
                    type="button"
                    onClick={selectionInspector.distributeEqualGap}
                    className="min-h-[34px] sm:min-h-[30px] px-2 rounded-md bg-white/10 hover:bg-white/20 flex-shrink-0 inline-flex items-center gap-1 text-[11px] font-medium"
                    title="Equal vertical spacing"
                  >
                    <Rows3 className="w-4 h-4" />
                    <span className="hidden sm:inline">Gap</span>
                  </button>
                )}

                {selectionInspector.questionMeta && (
                  <>
                    <span className="w-px h-5 bg-white/20 mx-0.5 flex-shrink-0" />
                    <div className="inline-flex items-center rounded-md bg-white/10 overflow-hidden flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => selectionInspector.changeAnswerLines(-1)}
                        className="min-h-[34px] sm:min-h-[30px] px-2.5 hover:bg-white/20 text-xs font-bold"
                        title="Fewer answer lines"
                      >
                        L−
                      </button>
                      <span className="px-2 text-xs font-semibold tabular-nums text-white/90">
                        {selectionInspector.questionMeta.answerLines}
                      </span>
                      <button
                        type="button"
                        onClick={() => selectionInspector.changeAnswerLines(1)}
                        className="min-h-[34px] sm:min-h-[30px] px-2.5 hover:bg-white/20 text-xs font-bold"
                        title="More answer lines"
                      >
                        L+
                      </button>
                    </div>
                  </>
                )}

                <span className="w-px h-5 bg-white/20 mx-0.5 flex-shrink-0" />

                <button
                  type="button"
                  onClick={selectionInspector.resetSelected}
                  className="min-h-[34px] sm:min-h-[30px] px-2.5 rounded-md bg-white/10 hover:bg-red-600 flex-shrink-0 inline-flex items-center gap-1 text-[11px] font-medium"
                  title="Reset selected"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Reset</span>
                </button>

                <button
                  type="button"
                  onClick={selectionInspector.clearSelection}
                  className="min-h-[34px] sm:min-h-[30px] px-2.5 rounded-md bg-[#2d6a4f] hover:bg-[#23543e] text-white text-[11px] font-semibold ml-auto flex-shrink-0"
                >
                  Done
                </button>
              </div>
            )}

            <ZoomablePreviewViewport
              scaleMode={scaleMode}
              fitScale={fitScale}
              onScaleChange={setScaleMode}
              onInteract={() => {
                if (typeof window !== 'undefined' && window.innerWidth < 1024 && mobilePane !== 'preview') {
                  setMobilePane('preview');
                }
              }}
              className="drafting-desk p-2 sm:p-4 flex-1 min-h-0"
            >
              <A4PaperPreview
                paper={paper}
                scale={scaleMode}
                maxFitScale={0.95}
                showAnswerKey={showAnswerKeyInPreview}
                interactive={interactiveEdit}
                multiSelectMode={multiSelectMode}
                activeScaleValue={activeScale}
                onCommitOverrides={handleCommitOverrides}
                onUpdateQuestionAnswerLines={handleUpdateQuestionAnswerLines}
                onInlineTextEdit={handleInlineTextEdit}
                onPageCountChange={handlePageCountChange}
                onFitScaleChange={handleFitScaleChange}
                onSelectionChange={(ids) => setSelectedLayoutCount(ids.length)}
                onSelectionInspectorChange={setSelectionInspector}
              />
            </ZoomablePreviewViewport>

            <div className="hidden sm:flex px-3 py-1 border-t border-[#e0dbd1] bg-[#f8f5ef] text-[10px] text-[#78716c] items-center justify-between flex-shrink-0">
              <span>
                {interactiveEdit
                  ? 'Click & drag to move · Arrow keys nudge (Shift = 10px) · Double-click text to edit'
                  : 'Pinch or Ctrl+Scroll to zoom preview · Press M for Move mode · ? for shortcuts'}
              </span>
              <span className="tabular-nums">{Math.round(activeScale * 100)}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Question Bank Modal */}
      <QuestionBankModal
        open={bankOpen}
        onClose={() => setBankOpen(false)}
        onInsertQuestion={insertQuestionFromBank}
        onSaveAllCurrent={() => handleSaveAllToBank(allQuestions, 'paper')}
        currentQuestionCount={allQuestions.length}
        isUploading={savingToBank}
      />

      {/* Choose Folder Modal when saving single/all questions */}
      <SaveToFolderModal
        open={Boolean(saveFolderTarget)}
        title={saveFolderTarget?.label || 'Save to Question Bank'}
        count={saveFolderTarget?.questions.length || 0}
        defaultPathHint={
          paper.template.metadata.gradeClass && paper.template.metadata.subject
            ? `${paper.template.metadata.gradeClass} / ${paper.template.metadata.subject}`
            : ''
        }
        isSaving={savingToBank}
        onClose={() => {
          if (!savingToBank) setSaveFolderTarget(null);
        }}
        onConfirm={handleConfirmSaveToFolder}
      />
    </div>
  );
};
