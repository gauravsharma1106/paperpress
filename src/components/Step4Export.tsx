'use client';

import React, { useState } from 'react';
import { ExamPaper } from '@/types/exam';
import { A4PaperPreview } from './A4PaperPreview';
import { exportToDocx } from '@/lib/docx-export';
import { downloadExamAsPdf } from '@/lib/pdf-export';
import {
  Printer,
  FileDown,
  FileText,
  Save,
  ArrowLeft,
  Grid,
} from 'lucide-react';

interface Step4ExportProps {
  paper: ExamPaper;
  onBack: () => void;
  onGoToOmr: () => void;
}

export const Step4Export: React.FC<Step4ExportProps> = ({
  paper,
  onBack,
  onGoToOmr,
}) => {
  const [activeView, setActiveView] = useState<'paper' | 'answer-key'>('paper');
  const [isExportingDocx, setIsExportingDocx] = useState<boolean>(false);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [hasSavedJson, setHasSavedJson] = useState<boolean>(false);
  const [pageCount, setPageCount] = useState<number>(1);

  const totalQuestions = paper.sections.reduce((s, sec) => s + sec.questions.length, 0);

  const handlePrint = () => {
    const prevTitle = document.title;
    const cleanTitle = `${paper.template.institution.name}_${paper.template.metadata.subject}_${paper.template.metadata.gradeClass}`
      .trim()
      .replace(/[^a-zA-Z0-9_\-]/g, '_');
    document.title = cleanTitle || 'Exam_Paper';
    window.print();
    setTimeout(() => {
      document.title = prevTitle;
    }, 1500);
  };

  const handleDirectPdfDownload = async () => {
    try {
      setIsExportingPdf(true);
      const title = `${paper.template.institution.name}_${paper.template.metadata.subject}_Exam`;
      await downloadExamAsPdf(title, 'printable-exam-paper');
    } catch (err) {
      console.error('Failed to download PDF:', err);
      handlePrint();
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDocxExport = async (withAnswerKey: boolean = false) => {
    try {
      setIsExportingDocx(true);
      await exportToDocx(paper, withAnswerKey);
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
      encodeURIComponent(JSON.stringify(paper, null, 2));
    const a = document.createElement('a');
    a.setAttribute('href', dataStr);
    a.setAttribute('download', `${paper.template.metadata.subject || 'Exam'}_Paper.json`);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setHasSavedJson(true);
    setTimeout(() => setHasSavedJson(false), 2500);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-4 pb-20 md:pb-12 print-reset">
      {/* Clean utility action bar (no rainbow banner!) */}
      <div className="bg-white rounded-lg border border-[#e2e2dc] p-3.5 sm:p-4 space-y-3 print:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#1c1917]">
              Print &amp; Export
            </h1>
            <p className="text-xs text-neutral-500 tabular-nums">
              {pageCount} A4 {pageCount === 1 ? 'page' : 'pages'} · {totalQuestions} questions ·{' '}
              {paper.template.metadata.maxMarks} max marks
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onBack}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#d4d4cc] hover:bg-[#f4f4f1] text-xs font-medium text-neutral-700"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Editor
            </button>
            <button
              onClick={onGoToOmr}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#d4d4cc] hover:bg-[#f4f4f1] text-xs font-medium text-[#1b365d]"
            >
              <Grid className="w-3.5 h-3.5" />
              OMR Sheet &amp; Grading
            </button>
          </div>
        </div>

        <div className="pt-3 border-t border-[#ecece6] flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Segmented view switch */}
          <div className="inline-flex bg-[#f0f0ec] p-0.5 rounded-md border border-[#e2e2dc] self-start">
            <button
              onClick={() => setActiveView('paper')}
              className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                activeView === 'paper'
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Student Paper
            </button>
            <button
              onClick={() => setActiveView('answer-key')}
              className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                activeView === 'answer-key'
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Answer Key
            </button>
          </div>

          {/* Export buttons — clean disciplined hierarchy */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <button
              onClick={handlePrint}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-[#1b365d] hover:bg-[#142847] text-white text-xs font-medium transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>

            <button
              onClick={handleDirectPdfDownload}
              disabled={isExportingPdf}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-md border border-[#d4d4cc] bg-white hover:bg-[#f4f4f1] text-neutral-800 text-xs font-medium disabled:opacity-50"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isExportingPdf ? 'Generating...' : 'Download PDF'}</span>
            </button>

            <button
              onClick={() => handleDocxExport(activeView === 'answer-key')}
              disabled={isExportingDocx}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-md border border-[#d4d4cc] bg-white hover:bg-[#f4f4f1] text-neutral-800 text-xs font-medium disabled:opacity-50"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>{isExportingDocx ? 'Generating...' : 'Word (.docx)'}</span>
            </button>

            <button
              onClick={handleExportJson}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-[#e2e2dc] bg-white hover:bg-[#f4f4f1] text-neutral-600 text-xs font-medium"
              title="Save editable backup"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{hasSavedJson ? 'Saved' : 'Backup JSON'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Multi-Page Paginated A4 Sheet Stack */}
      <div className="drafting-desk rounded-lg border border-[#d6d0c4] p-3 sm:p-6 md:p-8 print-reset">
        <A4PaperPreview
          paper={paper}
          scale="fit"
          maxFitScale={1}
          showAnswerKey={activeView === 'answer-key'}
          onPageCountChange={setPageCount}
          exportContainerId="printable-exam-paper"
        />
      </div>

      {/* Mobile bottom action bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 px-3 py-2.5 bg-white border-t border-[#e2e2dc] z-40 flex items-center justify-between gap-2 print:hidden">
        <button
          onClick={onBack}
          className="px-3 py-2 rounded-md border border-[#d4d4cc] text-neutral-700 text-xs font-medium"
        >
          Editor
        </button>
        <button
          onClick={handleDirectPdfDownload}
          disabled={isExportingPdf}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-md bg-[#1b365d] text-white text-xs font-medium disabled:opacity-50"
        >
          <FileText className="w-3.5 h-3.5" />
          <span>{isExportingPdf ? 'Saving...' : 'Download PDF'}</span>
        </button>
        <button
          onClick={handlePrint}
          className="px-3 py-2 rounded-md border border-[#d4d4cc] bg-white text-neutral-800 text-xs font-medium"
          aria-label="Print"
        >
          <Printer className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
