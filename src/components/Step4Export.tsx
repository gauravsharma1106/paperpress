'use client';

import React, { useState, useMemo, useRef } from 'react';
import { ExamPaper, PaperSetCode } from '@/types/exam';
import { A4PaperPreview } from './A4PaperPreview';
import { exportToDocx } from '@/lib/docx-export';
import { downloadExamAsPdf } from '@/lib/pdf-export';
import { generatePaperSet } from '@/lib/set-shuffler';
import { checkPaperHealth } from '@/lib/paper-health';
import {
  Printer,
  FileDown,
  FileText,
  Save,
  Upload,
  ArrowLeft,
  Grid,
  Shuffle,
  AlertTriangle,
  Package,
} from 'lucide-react';

interface Step4ExportProps {
  paper: ExamPaper;
  onImportPaper?: (imported: ExamPaper) => void;
  onBack: () => void;
  onGoToOmr: () => void;
}

export const Step4Export: React.FC<Step4ExportProps> = ({
  paper,
  onImportPaper,
  onBack,
  onGoToOmr,
}) => {
  const [activeView, setActiveView] = useState<'paper' | 'answer-key'>('paper');
  const [activeSet, setActiveSet] = useState<'original' | PaperSetCode>('original');
  const [lowInkOverride, setLowInkOverride] = useState<boolean>(
    Boolean(paper.template.styling.lowInkMode)
  );
  const [halfSheetOverride, setHalfSheetOverride] = useState<boolean>(
    Boolean(paper.template.styling.halfSheetMode)
  );
  const [isExportingDocx, setIsExportingDocx] = useState<boolean>(false);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [isBundling, setIsBundling] = useState<boolean>(false);
  const [hasSavedJson, setHasSavedJson] = useState<boolean>(false);
  const [pageCount, setPageCount] = useState<number>(1);
  const importRef = useRef<HTMLInputElement>(null);

  const displayedPaper = useMemo(() => {
    const base: ExamPaper =
      activeSet === 'original' ? paper : generatePaperSet(paper, activeSet);
    return {
      ...base,
      template: {
        ...base.template,
        styling: {
          ...base.template.styling,
          lowInkMode: lowInkOverride,
          halfSheetMode: halfSheetOverride,
        },
      },
    };
  }, [paper, activeSet, lowInkOverride, halfSheetOverride]);

  const healthIssues = useMemo(() => checkPaperHealth(displayedPaper), [displayedPaper]);
  const totalQuestions = displayedPaper.sections.reduce((s, sec) => s + sec.questions.length, 0);

  const handlePrint = () => {
    const prevTitle = document.title;
    const setSuffix = activeSet === 'original' ? '' : `_Set_${activeSet}`;
    const cleanTitle =
      `${paper.template.institution.name}_${paper.template.metadata.subject}${setSuffix}`
        .trim()
        .replace(/[^a-zA-Z0-9_\-]/g, '_');
    document.title = cleanTitle || 'Exam_Paper';
    window.print();
    setTimeout(() => {
      document.title = prevTitle;
    }, 1500);
  };

  const handleDirectPdfDownload = async (mode: 'paper' | 'answer-key' = activeView) => {
    try {
      setIsExportingPdf(true);
      const setSuffix = activeSet === 'original' ? '' : `_Set_${activeSet}`;
      const viewSuffix = mode === 'answer-key' ? '_Answer_Key' : '';
      const title = `${paper.template.institution.name}_${paper.template.metadata.subject}${setSuffix}${viewSuffix}`;
      await downloadExamAsPdf(title, 'printable-exam-paper', {
        pageSize: displayedPaper.template.styling.pageSize || 'A4',
        halfSheetMode: mode === 'paper' ? halfSheetOverride : false,
      });
    } catch (err) {
      console.error('Failed to download PDF:', err);
      handlePrint();
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadTeacherPack = async () => {
    setIsBundling(true);
    const prevView = activeView;
    try {
      setActiveView('paper');
      await new Promise((r) => setTimeout(r, 250));
      await handleDirectPdfDownload('paper');

      setActiveView('answer-key');
      await new Promise((r) => setTimeout(r, 250));
      await handleDirectPdfDownload('answer-key');
    } finally {
      setActiveView(prevView);
      setIsBundling(false);
    }
  };

  const handleDocxExport = async (withAnswerKey: boolean = false) => {
    try {
      setIsExportingDocx(true);
      await exportToDocx(displayedPaper, withAnswerKey);
    } catch (err) {
      console.error('Failed to export DOCX:', err);
      alert('Error generating DOCX file.');
    } finally {
      setIsExportingDocx(false);
    }
  };

  const handleExportJson = () => {
    const dataStr =
      'data:text/json;charset=utf-8,' +
      encodeURIComponent(JSON.stringify(displayedPaper, null, 2));
    const a = document.createElement('a');
    a.setAttribute('href', dataStr);
    a.setAttribute('download', `${paper.template.metadata.subject || 'Exam'}_Paper.json`);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setHasSavedJson(true);
    setTimeout(() => setHasSavedJson(false), 2500);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onImportPaper) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (parsed?.template && parsed?.sections) {
        onImportPaper(parsed);
      } else {
        alert('Invalid PaperPress backup JSON.');
      }
    } catch {
      alert('Could not read JSON file.');
    }
    e.target.value = '';
  };

  return (
    <div className="max-w-5xl mx-auto space-y-4 pb-20 md:pb-12 print-reset">
      {/* Utility bar */}
      <div className="bg-[#fffefc] rounded-lg border border-[#e0dbd1] p-3.5 sm:p-4 space-y-3 print:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#1c1917]">
              Print &amp; Export
            </h1>
            <p className="text-xs text-[#78716c] tabular-nums">
              {pageCount} {displayedPaper.template.styling.pageSize || 'A4'}{' '}
              {pageCount === 1 ? 'page' : 'pages'} · {totalQuestions} questions ·{' '}
              {paper.template.metadata.maxMarks} max marks
              {activeSet !== 'original' ? ` · Set ${activeSet} (shuffled)` : ''}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onBack}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#d6d0c4] hover:bg-[#e9e4da] text-xs font-medium text-[#44403c]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Editor
            </button>
            <button
              onClick={onGoToOmr}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#e6c4b5] bg-[#f8ede8] hover:bg-[#f2dfd6] text-xs font-medium text-[#b44c2a]"
            >
              <Grid className="w-3.5 h-3.5" />
              OMR Sheet &amp; Grading
            </button>
          </div>
        </div>

        {/* Set A / B / C / D Shuffler + Print modes */}
        <div className="pt-3 border-t border-[#ece7dd] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#57534e] uppercase tracking-wider">
              <Shuffle className="w-3 h-3" /> Paper Set:
            </span>
            <div className="inline-flex bg-[#f0ece3] p-0.5 rounded-md border border-[#e0dbd1]">
              {(['original', 'A', 'B', 'C', 'D'] as const).map((code) => (
                <button
                  key={code}
                  onClick={() => setActiveSet(code)}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                    activeSet === code
                      ? 'bg-[#fffefc] text-[#1c1917] shadow-sm'
                      : 'text-[#57534e] hover:text-[#1c1917]'
                  }`}
                >
                  {code === 'original' ? 'Original' : `Set ${code}`}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-[#44403c]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={lowInkOverride}
                onChange={(e) => setLowInkOverride(e.target.checked)}
                className="accent-[#1b365d]"
              />
              <span>Low-Ink B&amp;W</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={halfSheetOverride}
                onChange={(e) => setHalfSheetOverride(e.target.checked)}
                className="accent-[#1b365d]"
              />
              <span>2-per-page PDF</span>
            </label>
          </div>
        </div>

        {/* View switch + Export Buttons */}
        <div className="pt-3 border-t border-[#ece7dd] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="inline-flex bg-[#f0ece3] p-0.5 rounded-md border border-[#e0dbd1] self-start">
            <button
              onClick={() => setActiveView('paper')}
              className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                activeView === 'paper'
                  ? 'bg-[#fffefc] text-[#1c1917] shadow-sm'
                  : 'text-[#57534e] hover:text-[#1c1917]'
              }`}
            >
              Student Paper
            </button>
            <button
              onClick={() => setActiveView('answer-key')}
              className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                activeView === 'answer-key'
                  ? 'bg-[#fffefc] text-[#1c1917] shadow-sm'
                  : 'text-[#57534e] hover:text-[#1c1917]'
              }`}
            >
              Answer Key
            </button>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <button
              onClick={handlePrint}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-[#1b365d] hover:bg-[#142847] text-white text-xs font-medium transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>

            <button
              onClick={() => handleDirectPdfDownload()}
              disabled={isExportingPdf || isBundling}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-[#d6d0c4] bg-white hover:bg-[#e9e4da] text-[#1c1917] text-xs font-medium disabled:opacity-50"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isExportingPdf ? 'Saving...' : 'Download PDF'}</span>
            </button>

            <button
              onClick={handleDownloadTeacherPack}
              disabled={isBundling || isExportingPdf}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-[#d6d0c4] bg-white hover:bg-[#e9e4da] text-[#1c1917] text-xs font-medium disabled:opacity-50"
              title="Download both Student Paper PDF and Master Answer Key PDF"
            >
              <Package className="w-3.5 h-3.5" />
              <span>{isBundling ? 'Bundling...' : 'Teacher Pack'}</span>
            </button>

            <button
              onClick={() => handleDocxExport(activeView === 'answer-key')}
              disabled={isExportingDocx}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-[#d6d0c4] bg-white hover:bg-[#e9e4da] text-[#1c1917] text-xs font-medium disabled:opacity-50"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>{isExportingDocx ? 'Saving...' : 'Word (.docx)'}</span>
            </button>

            <button
              onClick={handleExportJson}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md border border-[#e0dbd1] bg-white hover:bg-[#e9e4da] text-[#57534e] text-xs font-medium"
              title="Export editable backup JSON"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{hasSavedJson ? 'Saved' : 'Backup'}</span>
            </button>

            {onImportPaper && (
              <>
                <input
                  ref={importRef}
                  type="file"
                  accept="application/json"
                  onChange={handleImportJson}
                  className="hidden"
                />
                <button
                  onClick={() => importRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md border border-[#e0dbd1] bg-white hover:bg-[#e9e4da] text-[#57534e] text-xs font-medium"
                  title="Import backup JSON from another device"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Restore</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Health Warnings */}
      {healthIssues.length > 0 && (
        <div className="bg-[#fdf4ee] border border-[#ecc9b5] rounded-lg px-4 py-2.5 text-xs text-[#7c2d12] flex items-start gap-2 print:hidden">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5 text-[#b44c2a]" />
          <div className="space-y-0.5">
            <span className="font-semibold">Pre-print check:</span>
            <ul className="list-disc list-inside">
              {healthIssues.map((iss) => (
                <li key={iss.id}>{iss.message}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Multi-Page Paginated Sheet Stack */}
      <div className="drafting-desk rounded-lg border border-[#d6d0c4] p-3 sm:p-6 md:p-8 print-reset">
        <A4PaperPreview
          paper={displayedPaper}
          scale="fit"
          maxFitScale={1}
          showAnswerKey={activeView === 'answer-key'}
          onPageCountChange={setPageCount}
          exportContainerId="printable-exam-paper"
        />
      </div>

      {/* Mobile bottom action bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 px-3 py-2.5 bg-[#fffefc] border-t border-[#e0dbd1] z-40 flex items-center justify-between gap-2 print:hidden">
        <button
          onClick={onBack}
          className="px-3 py-2 rounded-md border border-[#d6d0c4] text-[#44403c] text-xs font-medium"
        >
          Editor
        </button>
        <button
          onClick={() => handleDirectPdfDownload()}
          disabled={isExportingPdf}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-md bg-[#1b365d] text-white text-xs font-medium disabled:opacity-50"
        >
          <FileText className="w-3.5 h-3.5" />
          <span>{isExportingPdf ? 'Saving...' : 'Download PDF'}</span>
        </button>
        <button
          onClick={handlePrint}
          className="px-3 py-2 rounded-md border border-[#d6d0c4] bg-white text-[#1c1917] text-xs font-medium"
          aria-label="Print"
        >
          <Printer className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
