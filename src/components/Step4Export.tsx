'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  ExamPaper,
  PaperSetCode,
  SheetOrientation,
  TwoUpArrangement,
  TwoUpContentMode,
} from '@/types/exam';
import { A4PaperPreview } from './A4PaperPreview';
import { exportToDocx } from '@/lib/docx-export';
import { downloadExamAsPdf, captureSheetThumbnails } from '@/lib/pdf-export';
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
  Columns2,
  Rows2,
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
  const [pagesPerSheet, setPagesPerSheet] = useState<1 | 2>(
    paper.template.styling.halfSheetMode ? 2 : 1
  );
  const [sheetOrientation, setSheetOrientation] = useState<SheetOrientation>(
    paper.template.styling.sheetOrientation ||
      (paper.template.styling.halfSheetMode ? 'landscape' : 'portrait')
  );
  const [twoUpArrangement, setTwoUpArrangement] = useState<TwoUpArrangement>(
    paper.template.styling.twoUpArrangement || 'side-by-side'
  );
  const [twoUpContentMode, setTwoUpContentMode] = useState<TwoUpContentMode>(
    paper.template.styling.twoUpContentMode || 'duplicate'
  );

  const [twoUpThumbnails, setTwoUpThumbnails] = useState<string[]>([]);
  const [isBuildingPreview, setIsBuildingPreview] = useState<boolean>(false);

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
          halfSheetMode: pagesPerSheet === 2,
          sheetOrientation,
          twoUpArrangement,
          twoUpContentMode,
        },
      },
    };
  }, [
    paper,
    activeSet,
    lowInkOverride,
    pagesPerSheet,
    sheetOrientation,
    twoUpArrangement,
    twoUpContentMode,
  ]);

  const pageSize = displayedPaper.template.styling.pageSize || 'A4';
  const healthIssues = useMemo(() => checkPaperHealth(displayedPaper), [displayedPaper]);
  const totalQuestions = displayedPaper.sections.reduce((s, sec) => s + sec.questions.length, 0);

  // Dynamically inject @page orientation rule so native Print / Save PDF respects Vertical vs Horizontal!
  useEffect(() => {
    const styleId = 'paperpress-dynamic-page-style';
    let el = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement('style');
      el.id = styleId;
      document.head.appendChild(el);
    }
    el.textContent = `@media print { @page { size: ${pageSize} ${sheetOrientation}; margin: 0 !important; } }`;
    return () => {
      if (el && el.parentNode) el.parentNode.removeChild(el);
    };
  }, [pageSize, sheetOrientation]);

  // Capture crisp live thumbnails whenever 2-per-sheet preview is active
  useEffect(() => {
    if (pagesPerSheet !== 2) {
      setTwoUpThumbnails([]);
      return;
    }
    let cancelled = false;
    setIsBuildingPreview(true);
    const timer = setTimeout(async () => {
      try {
        const thumbs = await captureSheetThumbnails('printable-exam-paper', pageSize);
        if (!cancelled) setTwoUpThumbnails(thumbs);
      } finally {
        if (!cancelled) setIsBuildingPreview(false);
      }
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pagesPerSheet, pageSize, displayedPaper, activeView]);

  const twoUpPairs = useMemo(() => {
    if (twoUpThumbnails.length === 0) return [];
    const pairs: Array<[string, string | null, string]> = [];
    if (twoUpContentMode === 'consecutive') {
      for (let i = 0; i < twoUpThumbnails.length; i += 2) {
        pairs.push([
          twoUpThumbnails[i],
          twoUpThumbnails[i + 1] || null,
          `Pages ${i + 1}${twoUpThumbnails[i + 1] ? ` + ${i + 2}` : ''}`,
        ]);
      }
    } else {
      twoUpThumbnails.forEach((img, i) => {
        pairs.push([img, img, `Page ${i + 1} (×2 copies)`]);
      });
    }
    return pairs;
  }, [twoUpThumbnails, twoUpContentMode]);

  const handleSetPagesPerSheet = (n: 1 | 2) => {
    setPagesPerSheet(n);
    if (n === 2) {
      setSheetOrientation(twoUpArrangement === 'side-by-side' ? 'landscape' : 'portrait');
    } else {
      setSheetOrientation('portrait');
    }
  };

  const handleSetArrangement = (arr: TwoUpArrangement) => {
    setTwoUpArrangement(arr);
    // Suggest natural matching orientation automatically (user can still override!)
    setSheetOrientation(arr === 'side-by-side' ? 'landscape' : 'portrait');
  };

  const handlePrint = async () => {
    if (pagesPerSheet === 2) {
      // Open a clean print window containing the exact rendered 2-up composition!
      const thumbs =
        twoUpThumbnails.length > 0
          ? twoUpThumbnails
          : await captureSheetThumbnails('printable-exam-paper', pageSize);
      const pairs: Array<[string, string | null]> = [];
      if (twoUpContentMode === 'consecutive') {
        for (let i = 0; i < thumbs.length; i += 2) pairs.push([thumbs[i], thumbs[i + 1] || null]);
      } else {
        thumbs.forEach((t) => pairs.push([t, t]));
      }
      const win = window.open('', '_blank');
      if (!win) {
        handleDirectPdfDownload();
        return;
      }
      const flexDir = twoUpArrangement === 'side-by-side' ? 'row' : 'column';
      const divider =
        twoUpArrangement === 'side-by-side'
          ? 'border-left: 1px dashed #999; width: 0; height: 100%;'
          : 'border-top: 1px dashed #999; height: 0; width: 100%;';
      const sheetsHtml = pairs
        .map(
          ([a, b]) => `
        <div class="sheet">
          <div class="slot"><img src="${a}" /></div>
          <div class="divider"></div>
          <div class="slot">${b ? `<img src="${b}" />` : ''}</div>
        </div>`
        )
        .join('');
      win.document.write(`<!doctype html><html><head><title>Print 2-per-Sheet</title><style>
        @page { size: ${pageSize} ${sheetOrientation}; margin: 0; }
        body { margin: 0; padding: 0; background: #fff; }
        .sheet { display: flex; flex-direction: ${flexDir}; align-items: stretch; justify-content: center; gap: 4mm; padding: 4mm; box-sizing: border-box; width: 100vw; height: 100vh; page-break-after: always; }
        .sheet:last-child { page-break-after: auto; }
        .slot { flex: 1; display: flex; align-items: center; justify-content: center; min-width: 0; min-height: 0; }
        .slot img { max-width: 100%; max-height: 100%; object-fit: contain; }
        .divider { ${divider} flex-shrink: 0; }
      </style></head><body>${sheetsHtml}<script>window.onload=function(){window.print();}</script></body></html>`);
      win.document.close();
      return;
    }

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
      const sheetSuffix = pagesPerSheet === 2 ? `_2up_${twoUpArrangement}` : '';
      const title = `${paper.template.institution.name}_${paper.template.metadata.subject}${setSuffix}${viewSuffix}${sheetSuffix}`;
      await downloadExamAsPdf(title, 'printable-exam-paper', {
        pageSize,
        halfSheetMode: pagesPerSheet === 2 && mode === 'paper',
        sheetOrientation: mode === 'paper' ? sheetOrientation : 'portrait',
        twoUpArrangement,
        twoUpContentMode,
      });
    } catch (err) {
      console.error('Failed to download PDF:', err);
      window.print();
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
              {pageCount} {pageSize} {pageCount === 1 ? 'page' : 'pages'} · {totalQuestions} questions ·{' '}
              {paper.template.metadata.maxMarks} max marks
              {pagesPerSheet === 2
                ? ` · 2 per sheet (${twoUpArrangement}, ${sheetOrientation})`
                : ` · ${sheetOrientation}`}
              {activeSet !== 'original' ? ` · Set ${activeSet}` : ''}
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

        {/* Set Shuffler + Full Pages-per-Sheet & Orientation Controls */}
        <div className="pt-3 border-t border-[#ece7dd] space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#57534e] uppercase tracking-wider">
                <Shuffle className="w-3 h-3" /> Set:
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

            <label className="inline-flex items-center gap-1.5 text-xs text-[#44403c] cursor-pointer">
              <input
                type="checkbox"
                checked={lowInkOverride}
                onChange={(e) => setLowInkOverride(e.target.checked)}
                className="accent-[#1b365d]"
              />
              <span>Low-Ink B&amp;W (Photocopy-Safe)</span>
            </label>
          </div>

          {/* Dedicated Sheet Layout Bar: 1 vs 2 per sheet, Side-by-Side vs Top-Bottom, Vertical vs Horizontal */}
          <div className="p-2.5 rounded-md bg-[#f8f5ef] border border-[#e0dbd1] flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#78716c]">
                Pages / Sheet:
              </span>
              <div className="inline-flex bg-white p-0.5 rounded border border-[#d6d0c4]">
                <button
                  onClick={() => handleSetPagesPerSheet(1)}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium ${
                    pagesPerSheet === 1 ? 'bg-[#1b365d] text-white' : 'text-[#57534e]'
                  }`}
                >
                  1 per sheet
                </button>
                <button
                  onClick={() => handleSetPagesPerSheet(2)}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium ${
                    pagesPerSheet === 2 ? 'bg-[#1b365d] text-white' : 'text-[#57534e]'
                  }`}
                >
                  2 per sheet
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#78716c]">
                Orientation:
              </span>
              <div className="inline-flex bg-white p-0.5 rounded border border-[#d6d0c4]">
                <button
                  onClick={() => setSheetOrientation('portrait')}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium ${
                    sheetOrientation === 'portrait' ? 'bg-[#1b365d] text-white' : 'text-[#57534e]'
                  }`}
                >
                  Vertical
                </button>
                <button
                  onClick={() => setSheetOrientation('landscape')}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium ${
                    sheetOrientation === 'landscape' ? 'bg-[#1b365d] text-white' : 'text-[#57534e]'
                  }`}
                >
                  Horizontal
                </button>
              </div>
            </div>

            {pagesPerSheet === 2 && (
              <>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#78716c]">
                    Layout:
                  </span>
                  <div className="inline-flex bg-white p-0.5 rounded border border-[#d6d0c4]">
                    <button
                      onClick={() => handleSetArrangement('side-by-side')}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium ${
                        twoUpArrangement === 'side-by-side'
                          ? 'bg-[#2d6a4f] text-white'
                          : 'text-[#57534e]'
                      }`}
                    >
                      <Columns2 className="w-3 h-3" /> Side by Side
                    </button>
                    <button
                      onClick={() => handleSetArrangement('top-bottom')}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium ${
                        twoUpArrangement === 'top-bottom'
                          ? 'bg-[#2d6a4f] text-white'
                          : 'text-[#57534e]'
                      }`}
                    >
                      <Rows2 className="w-3 h-3" /> Top &amp; Bottom
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#78716c]">
                    Pair:
                  </span>
                  <select
                    value={twoUpContentMode}
                    onChange={(e) => setTwoUpContentMode(e.target.value as TwoUpContentMode)}
                    className="px-2 py-1 rounded border border-[#d6d0c4] bg-white text-[11px]"
                  >
                    <option value="duplicate">2× Same Page (cut copies)</option>
                    <option value="consecutive">Page 1 + Page 2</option>
                  </select>
                </div>
              </>
            )}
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

      {/* LIVE 2-PER-SHEET PREVIEW when pagesPerSheet === 2 */}
      {pagesPerSheet === 2 && (
        <div className="drafting-desk rounded-lg border border-[#d6d0c4] p-4 sm:p-6 space-y-5 print:hidden">
          <div className="flex items-center justify-between text-xs text-[#44403c]">
            <span className="font-semibold">
              Live 2-Per-Sheet Preview ({sheetOrientation === 'landscape' ? 'Horizontal' : 'Vertical'} ·{' '}
              {twoUpArrangement === 'side-by-side' ? 'Side by Side' : 'Top & Bottom'})
            </span>
            {isBuildingPreview && <span className="text-[#b44c2a]">Updating preview...</span>}
          </div>

          <div className="flex flex-col items-center gap-6">
            {twoUpPairs.map(([a, b, label], idx) => (
              <div key={idx} className="w-full flex flex-col items-center gap-1.5">
                <span className="text-[11px] font-medium text-[#57534e] tabular-nums">
                  Sheet {idx + 1} of {twoUpPairs.length} — {label}
                </span>
                <div
                  className="bg-white border border-[#c7c0b2] shadow-lg p-2.5 sm:p-3 flex gap-2.5 w-full"
                  style={{
                    maxWidth: sheetOrientation === 'landscape' ? '860px' : '580px',
                    aspectRatio: sheetOrientation === 'landscape' ? '297 / 210' : '210 / 297',
                    flexDirection: twoUpArrangement === 'side-by-side' ? 'row' : 'column',
                  }}
                >
                  <div className="flex-1 min-w-0 min-h-0 flex items-center justify-center bg-[#fafaf8] border border-[#ece7dd] p-1">
                    <img src={a} alt="First slot" className="max-w-full max-h-full object-contain" />
                  </div>
                  <div
                    className={
                      twoUpArrangement === 'side-by-side'
                        ? 'border-l border-dashed border-[#a8a29e] self-stretch'
                        : 'border-t border-dashed border-[#a8a29e] w-full'
                    }
                  />
                  <div className="flex-1 min-w-0 min-h-0 flex items-center justify-center bg-[#fafaf8] border border-[#ece7dd] p-1">
                    {b ? (
                      <img src={b} alt="Second slot" className="max-w-full max-h-full object-contain" />
                    ) : (
                      <span className="text-[11px] text-[#a8a29e]">Blank</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Hidden source (kept mounted for 2-up capture) or normal 1-per-sheet live stack */}
      <div
        className={
          pagesPerSheet === 2
            ? 'fixed left-[-99999px] top-0 pointer-events-none opacity-0 print:static print:opacity-100 print:pointer-events-auto'
            : 'drafting-desk rounded-lg border border-[#d6d0c4] p-3 sm:p-6 md:p-8 print-reset'
        }
      >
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
