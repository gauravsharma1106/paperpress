'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { ExamPaper, ExamTemplate, ExamSection, OmrConfig, PaperMode } from '@/types/exam';
import {
  DEFAULT_TEMPLATE,
  SAMPLE_SCIENCE_RAW_TEXT,
  SAMPLE_MATH_RAW_TEXT,
  SAMPLE_HINDI_BILINGUAL_RAW_TEXT,
} from '@/lib/sample-data';
import { parsePastedExamText } from '@/lib/parser';
import { Navbar } from '@/components/Navbar';
import { Step0ModePicker } from '@/components/Step0ModePicker';
import { Step1TemplateBuilder } from '@/components/Step1TemplateBuilder';
import { Step2PasteParser } from '@/components/Step2PasteParser';
import { Step3Editor } from '@/components/Step3Editor';
import { Step4Export } from '@/components/Step4Export';
import { Step5OmrStudio } from '@/components/Step5OmrStudio';
import { KeyboardShortcutsModal } from '@/components/KeyboardShortcutsModal';
import { CloudPapersModal } from '@/components/CloudPapersModal';
import { useAuth } from '@/components/AuthProvider';
import { upsertCloudPaper, listCloudPapers } from '@/lib/cloud-sync';

const STORAGE_KEY = 'paperpress_current_paper_v2';
const MAX_HISTORY = 30;

function createBlankPaper(mode: PaperMode = 'standard', baseTemplate?: ExamTemplate): ExamPaper {
  const tpl: ExamTemplate = baseTemplate
    ? {
        ...JSON.parse(JSON.stringify(baseTemplate)),
        styling:
          mode === 'worksheet'
            ? {
                ...baseTemplate.styling,
                answerSpaceEnabled: true,
                answerSpaceLines: baseTemplate.styling.answerSpaceLines ?? 3,
                answerSpaceStyle: baseTemplate.styling.answerSpaceStyle || 'lines',
              }
            : mode === 'standard'
            ? { ...baseTemplate.styling, answerSpaceEnabled: false }
            : { ...baseTemplate.styling },
      }
    : JSON.parse(JSON.stringify(DEFAULT_TEMPLATE));

  if (mode === 'worksheet') {
    tpl.styling.answerSpaceEnabled = true;
    tpl.styling.answerSpaceLines = tpl.styling.answerSpaceLines ?? 3;
    tpl.styling.answerSpaceStyle = tpl.styling.answerSpaceStyle || 'lines';
  }

  return {
    id: `paper_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    mode,
    title: tpl.examTitle || 'Untitled Exam',
    template: tpl,
    sections: [
      {
        id: 'sec_1',
        title: 'SECTION A',
        description: '',
        questions: [],
      },
    ],
    totalAllocatedMarks: 0,
    updatedAt: new Date().toISOString(),
  };
}

export default function Home() {
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [paperMode, setPaperMode] = useState<PaperMode>('standard');
  const [hasSavedDraft, setHasSavedDraft] = useState<boolean>(false);
  const [isCloudDraft, setIsCloudDraft] = useState<boolean>(false);
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);
  const [cloudModalOpen, setCloudModalOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);
  const { user, configured, papersVersion, openAuthModal } = useAuth();
  const hasEditedRef = React.useRef<boolean>(false);
  const suppressNextAutoSyncRef = React.useRef<boolean>(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  const [template, setTemplate] = useState<ExamTemplate>(DEFAULT_TEMPLATE);
  const [rawText, setRawText] = useState<string>('');
  const [paper, setPaper] = useState<ExamPaper>(() => createBlankPaper('standard'));

  // Undo / Redo history stack
  const [historyPast, setHistoryPast] = useState<ExamPaper[]>([]);
  const [historyFuture, setHistoryFuture] = useState<ExamPaper[]>([]);

  const updatePaperWithHistory = useCallback((next: ExamPaper) => {
    hasEditedRef.current = true;
    setHasSavedDraft(true);
    setPaper((prev) => {
      setHistoryPast((p) => [...p.slice(-(MAX_HISTORY - 1)), prev]);
      setHistoryFuture([]);
      return { ...next, updatedAt: next.updatedAt || new Date().toISOString() };
    });
    setTemplate(next.template);
  }, []);

  const handleUndo = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setPaper((cur) => {
        setHistoryFuture((f) => [cur, ...f.slice(0, MAX_HISTORY - 1)]);
        return previous;
      });
      setTemplate(previous.template);
      return past.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistoryFuture((future) => {
      if (future.length === 0) return future;
      const next = future[0];
      setPaper((cur) => {
        setHistoryPast((p) => [...p.slice(-(MAX_HISTORY - 1)), cur]);
        return next;
      });
      setTemplate(next.template);
      return future.slice(1);
    });
  }, []);

  useEffect(() => {
    try {
      const saved =
        localStorage.getItem(STORAGE_KEY) || localStorage.getItem('examcrafter_current_paper');
      if (saved) {
        const parsed = JSON.parse(saved);
        const qCount = (parsed?.sections || []).reduce(
          (sum: number, s: ExamSection) => sum + (s?.questions?.length || 0),
          0
        );
        if (parsed?.template && parsed?.sections && (qCount > 0 || parsed?.template?.institution?.name)) {
          suppressNextAutoSyncRef.current = true;
          setPaper(parsed);
          setTemplate(parsed.template);
          setPaperMode(parsed.mode || 'standard');
          setHasSavedDraft(qCount > 0 || Boolean(parsed?.template?.examTitle));
        }
      }
    } catch (e) {
      console.warn('LocalStorage error:', e);
    }

    // Handle PWA App Shortcut deep links (?mode=standard|worksheet|omr)
    try {
      const params = new URLSearchParams(window.location.search);
      const modeParam = params.get('mode');
      if (modeParam === 'standard' || modeParam === 'worksheet' || modeParam === 'omr') {
        setPaperMode(modeParam);
        setPaper(createBlankPaper(modeParam));
        setRawText('');
        setCurrentStep(1);
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch {
      // ignore
    }
  }, []);

  // Automatically save draft to localStorage when user actually edited or has questions
  useEffect(() => {
    try {
      const qCount = paper.sections.reduce((s, sec) => s + sec.questions.length, 0);
      if (hasEditedRef.current || qCount > 0) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...paper, mode: paperMode }));
      }
    } catch {
      // Ignore quota exceeded
    }
  }, [paper, paperMode]);

  // REAL-TIME CROSS-DEVICE DRAFT SYNC (pull latest draft from Supabase on login / device switch)
  useEffect(() => {
    if (!user || !configured) {
      setIsCloudDraft(false);
      return;
    }
    let cancelled = false;

    (async () => {
      try {
        const rows = await listCloudPapers(user.id);
        if (cancelled || rows.length === 0) return;
        const latest = rows[0]; // sorted by updated_at desc
        const cloudTime = new Date(latest.updated_at).getTime();
        const localTime = paper.updatedAt ? new Date(paper.updatedAt).getTime() : 0;
        const localQCount = paper.sections.reduce((s, sec) => s + sec.questions.length, 0);

        if (!hasEditedRef.current && (localQCount === 0 || cloudTime > localTime + 2000)) {
          suppressNextAutoSyncRef.current = true;
          setPaper(latest.data);
          setTemplate(latest.data.template);
          setPaperMode((latest.mode as PaperMode) || latest.data.mode || 'standard');
          setHasSavedDraft(true);
          setIsCloudDraft(true);
          try {
            localStorage.setItem(
              STORAGE_KEY,
              JSON.stringify({ ...latest.data, mode: latest.mode || 'standard' })
            );
          } catch {
            // ignore
          }
        } else if (latest.id === paper.id) {
          setIsCloudDraft(true);
        }
      } catch {
        // ignore offline errors
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, configured, papersVersion]);

  // Auto-push active draft to Supabase (1.5s debounced) whenever signed-in user edits
  useEffect(() => {
    if (!user || !configured || !hasEditedRef.current) return;
    if (suppressNextAutoSyncRef.current) {
      suppressNextAutoSyncRef.current = false;
      return;
    }
    const qCount = paper.sections.reduce((s, sec) => s + sec.questions.length, 0);
    if (qCount === 0 && !paper.template.examTitle?.trim()) return;

    const timer = setTimeout(() => {
      upsertCloudPaper(user.id, { ...paper, mode: paperMode })
        .then(() => {
          setIsCloudDraft(true);
        })
        .catch(() => {
          // silently retry on next edit / reconnect
        });
    }, 1500);

    return () => clearTimeout(timer);
  }, [paper, paperMode, user, configured]);

  // Global keyboard shortcuts: Alt+0..5 step navigation, ? shortcuts modal, Ctrl+Z/Y on Steps 1-2
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        if (['0', '1', '2', '3', '4', '5'].includes(e.key)) {
          e.preventDefault();
          const stepNum = parseInt(e.key, 10);
          setCurrentStep(stepNum);
          return;
        }
      }

      if (e.key === '?' && !typing) {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }

      if (e.key === 'Escape' && shortcutsOpen) {
        setShortcutsOpen(false);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && !typing && currentStep !== 3) {
        if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
          e.preventDefault();
          handleUndo();
        } else if ((e.key.toLowerCase() === 'z' && e.shiftKey) || e.key.toLowerCase() === 'y') {
          e.preventDefault();
          handleRedo();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentStep, shortcutsOpen, handleUndo, handleRedo]);

  const handleSelectMode = (mode: PaperMode) => {
    // Always start with a clean empty slate when creating a new paper!
    const freshPaper = createBlankPaper(mode);
    setPaperMode(mode);
    setTemplate(freshPaper.template);
    setRawText('');
    setHistoryPast([]);
    setHistoryFuture([]);
    hasEditedRef.current = false;
    suppressNextAutoSyncRef.current = true;
    setPaper(freshPaper);
    setCurrentStep(1);
  };

  const handleResumeDraft = () => {
    setCurrentStep(3);
  };

  const handleTemplateChange = (updatedTemplate: ExamTemplate) => {
    setTemplate(updatedTemplate);
    updatePaperWithHistory({
      ...paper,
      template: updatedTemplate,
      title: updatedTemplate.examTitle,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleQuestionsParsed = (sections: ExamSection[], updatedRawText: string) => {
    setRawText(updatedRawText);
    const marksSum = sections.reduce(
      (sum, sec) =>
        sum + sec.questions.reduce((qSum, q) => qSum + (q.marks !== undefined ? q.marks : 0), 0),
      0
    );
    updatePaperWithHistory({
      ...paper,
      sections,
      totalAllocatedMarks: marksSum,
      updatedAt: new Date().toISOString(),
    });
    setCurrentStep(3);
  };

  const handleUpdateOmrConfig = (omr: OmrConfig) => {
    setPaper((prev) => ({ ...prev, mode: 'omr', omr, updatedAt: new Date().toISOString() }));
    setPaperMode('omr');
  };

  const handleImportPaper = (imported: ExamPaper) => {
    updatePaperWithHistory(imported);
    setTemplate(imported.template);
    if (imported.mode) setPaperMode(imported.mode);
  };

  const handleOpenCloudPaper = (loaded: ExamPaper, goToPrint?: boolean) => {
    updatePaperWithHistory(loaded);
    setTemplate(loaded.template);
    setPaperMode(loaded.mode || 'standard');
    setHasSavedDraft(true);
    setCurrentStep(goToPrint ? 4 : 3);
    showToast(`Loaded "${loaded.template.examTitle || 'Paper'}" from cloud`);
  };

  const handleSaveCurrentToCloud = async () => {
    if (!user) {
      openAuthModal('Sign in to save this paper to your cloud and print it from any PC.');
      return;
    }
    try {
      await upsertCloudPaper(user.id, { ...paper, mode: paperMode });
      showToast('Saved to cloud! Open it on any signed-in phone or PC.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Cloud save failed.');
    }
  };

  const handleReset = () => {
    if (confirm('Reset the entire paper? Unsaved changes will be cleared.')) {
      setTemplate(DEFAULT_TEMPLATE);
      setRawText('');
      setHistoryPast([]);
      setHistoryFuture([]);
      setPaper({
        id: `paper_${Date.now()}`,
        mode: paperMode,
        title: DEFAULT_TEMPLATE.examTitle,
        template: DEFAULT_TEMPLATE,
        sections: [
          {
            id: 'sec_1',
            title: 'SECTION A',
            description: 'Answer all questions.',
            questions: [],
          },
        ],
        totalAllocatedMarks: 0,
        updatedAt: new Date().toISOString(),
      });
      setHasSavedDraft(false);
      setCurrentStep(0);
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem('examcrafter_current_paper');
    }
  };

  const handleLoadPreset = (presetType: 'science' | 'math' | 'hindi') => {
    let presetText = SAMPLE_SCIENCE_RAW_TEXT;
    let newTemplate: ExamTemplate = { ...DEFAULT_TEMPLATE };

    if (presetType === 'math') {
      presetText = SAMPLE_MATH_RAW_TEXT;
      newTemplate = {
        ...DEFAULT_TEMPLATE,
        examTitle: 'ANNUAL MATHEMATICS EXAMINATION (2026 - 2027)',
        metadata: {
          ...DEFAULT_TEMPLATE.metadata,
          subject: 'MATHEMATICS',
          gradeClass: 'CLASS X',
          maxMarks: 15,
        },
      };
    } else if (presetType === 'hindi') {
      presetText = SAMPLE_HINDI_BILINGUAL_RAW_TEXT;
      newTemplate = {
        ...DEFAULT_TEMPLATE,
        examTitle: 'वार्षिक परीक्षा / ANNUAL EXAMINATION (2026 - 2027)',
        metadata: {
          ...DEFAULT_TEMPLATE.metadata,
          subject: 'सामाजिक विज्ञान / SOCIAL SCIENCE',
          gradeClass: 'कक्षा 10 / CLASS 10',
          maxMarks: 6,
        },
        styling: {
          ...DEFAULT_TEMPLATE.styling,
          fontFamily: 'hindi',
        },
      };
    }

    setRawText(presetText);
    setTemplate(newTemplate);
    const parsedSections = parsePastedExamText(presetText);
    const marksSum = parsedSections.reduce(
      (sum, sec) =>
        sum + sec.questions.reduce((qSum, q) => qSum + (q.marks !== undefined ? q.marks : 0), 0),
      0
    );

    updatePaperWithHistory({
      id: `paper_${Date.now()}`,
      mode: paperMode,
      title: newTemplate.examTitle,
      template: newTemplate,
      sections: parsedSections,
      totalAllocatedMarks: marksSum,
      updatedAt: new Date().toISOString(),
    });
    setCurrentStep(3);
  };

  const isSplitView = currentStep === 3;

  return (
    <div
      className={`bg-[#f2efe9] flex flex-col ${
        isSplitView ? 'h-[100dvh] overflow-hidden' : 'min-h-[100dvh] pb-safe'
      }`}
    >
      <Navbar
        currentStep={currentStep}
        paperMode={paperMode}
        onSelectStep={setCurrentStep}
        onSwitchMode={() => setCurrentStep(0)}
        onReset={handleReset}
        onLoadPreset={handleLoadPreset}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onOpenCloudPapers={() => setCloudModalOpen(true)}
      />

      <main
        className={`flex-1 max-w-[1440px] w-full mx-auto px-2.5 sm:px-6 print-reset ${
          isSplitView
            ? 'py-2 sm:py-3.5 min-h-0 overflow-hidden flex flex-col'
            : 'py-3 sm:py-6'
        }`}
      >
        {currentStep === 0 && (
          <Step0ModePicker
            hasSavedDraft={hasSavedDraft}
            isCloudDraft={isCloudDraft}
            savedTitle={paper.template.examTitle || paper.template.institution.name || paper.title}
            savedMode={paperMode}
            onSelectMode={handleSelectMode}
            onResumeDraft={handleResumeDraft}
            onLoadPreset={handleLoadPreset}
            onOpenCloudPapers={() => setCloudModalOpen(true)}
          />
        )}

        {currentStep === 1 && (
          <Step1TemplateBuilder
            template={template}
            onChange={handleTemplateChange}
            onNext={() => setCurrentStep(2)}
          />
        )}

        {currentStep === 2 && (
          <Step2PasteParser
            onParsed={handleQuestionsParsed}
            initialRawText={rawText}
            onBack={() => setCurrentStep(1)}
          />
        )}

        {currentStep === 3 && (
          <Step3Editor
            paper={paper}
            onChange={updatePaperWithHistory}
            onUndo={handleUndo}
            onRedo={handleRedo}
            canUndo={historyPast.length > 0}
            canRedo={historyFuture.length > 0}
            onNext={() => setCurrentStep(4)}
            onBack={() => setCurrentStep(2)}
          />
        )}

        {currentStep === 4 && (
          <Step4Export
            paper={paper}
            onImportPaper={handleImportPaper}
            onBack={() => setCurrentStep(3)}
            onGoToOmr={() => {
              setPaperMode('omr');
              setCurrentStep(5);
            }}
            onSaveToCloud={handleSaveCurrentToCloud}
          />
        )}

        {currentStep === 5 && (
          <Step5OmrStudio
            paper={paper}
            onUpdateOmrConfig={handleUpdateOmrConfig}
            onBack={() => setCurrentStep(4)}
          />
        )}
      </main>

      <CloudPapersModal
        open={cloudModalOpen}
        currentPaper={{ ...paper, mode: paperMode }}
        onClose={() => setCloudModalOpen(false)}
        onOpenPaper={handleOpenCloudPaper}
      />

      <KeyboardShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />

      {toast && (
        <div className="fixed top-[calc(70px+env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[100] px-4 py-2 rounded-full bg-[#1c1917] text-white text-xs font-medium shadow-lg print:hidden">
          {toast}
        </div>
      )}
    </div>
  );
}
