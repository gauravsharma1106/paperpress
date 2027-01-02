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
import { ZoomablePreviewViewport } from './ZoomablePreviewViewport';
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
  AlertTriangle,
  Package,
  Columns2,
  Rows2,
  SlidersHorizontal,
  ChevronDown,
  X,
  Cloud,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface Step4ExportProps {
  paper: ExamPaper;
  onImportPaper?: (imported: ExamPaper) => void;
  onBack: () => void;
  onGoToOmr: () => void;
  onSaveToCloud?: () => void;
}

export const Step4Export: React.FC<Step4ExportProps> = ({
  paper,
  onImportPaper,
  onBack,
  onGoToOmr,
  onSaveToCloud,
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
  const [optionsOpen, setOptionsOpen] = useState<boolean>(false);

  const [twoUpThumbnails, setTwoUpThumbnails] = useState<string[]>([]);
  const [isBuildingPreview, setIsBuildingPreview] = useState<boolean>(false);

  const [isExportingDocx, setIsExportingDocx] = useState<boolean>(false);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [isBundling, setIsBundling] = useState<boolean>(false);
  const [hasSavedJson, setHasSavedJson] = useState<boolean>(false);
  const [pageCount, setPageCount] = useState<number>(1);
  const [scaleMode, setScaleMode] = useState<'fit' | number>('fit');
  const [fitScale, setFitScale] = useState<number>(0.65);
  const importRef = useRef<HTMLInputElement>(null);
  const activeScale = scaleMode === 'fit' ? fitScale : scaleMode;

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
    setSheetOrientation(arr === 'side-by-side' ? 'landscape' : 'portrait');
  };

  const handlePrint = async () => {
    if (pagesPerSheet === 2) {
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
    <div className="relative -mx-2.5 sm:-mx-6 -my-3 sm:-my-6 min-h-[calc(100dvh-56px)] drafting-desk flex flex-col pb-40 sm:pb-32 print-reset">
      {/* Subtle floating meta + zoom bar at top */}
      <div className="sticky top-[56px] lg:top-[56px] z-20 px-3 sm:px-5 pt-2.5 pb-1 flex items-center justify-between gap-2 print:hidden">
        <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 rounded-full bg-[#fffefc]/85 backdrop-blur-md border border-[#d6d0c4]/80 shadow-sm text-[11px] text-[#44403c] tabular-nums truncate">
          <span className="font-semibold text-[#1c1917]">
            {pageCount} {pageSize} {pageCount === 1 ? 'p' : 'pp'}
          </span>
          <span className="opacity-40">·</span>
          <span>{totalQuestions}Q</span>
          <span className="hidden xs:inline opacity-40">·</span>
          <span className="hidden xs:inline">{paper.template.metadata.maxMarks}m</span>
          {pagesPerSheet === 2 && (
            <>
              <span className="opacity-40">·</span>
              <span className="font-semibold text-[#2d6a4f]">
                2-up {sheetOrientation === 'landscape' ? 'Horiz' : 'Vert'}
              </span>
            </>
          )}
          {activeSet !== 'original' && (
            <>
              <span className="opacity-40">·</span>
              <span className="font-semibold text-[#1b365d]">Set {activeSet}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {/* Compact Zoom Pill */}
          <div className="inline-flex items-center rounded-full bg-[#fffefc]/85 backdrop-blur-md border border-[#d6d0c4]/80 shadow-sm overflow-hidden">
            <button
              onClick={() =>
                setScaleMode((prev) =>
                  Math.max(0.25, Math.round(((prev === 'fit' ? fitScale : prev) - 0.15) * 100) / 100)
                )
              }
              className="p-1.5 text-[#57534e] hover:text-[#1c1917]"
              title="Zoom out"
            >
              <ZoomOut className="w-3 h-3" />
            </button>
            <button
              onClick={() => setScaleMode('fit')}
              className="px-1.5 text-[10px] font-semibold tabular-nums text-[#1b365d] border-x border-[#e0dbd1] min-w-[34px]"
              title="Reset fit"
            >
              {scaleMode === 'fit' ? 'Fit' : `${Math.round(activeScale * 100)}%`}
            </button>
            <button
              onClick={() =>
                setScaleMode((prev) =>
                  Math.min(3, Math.round(((prev === 'fit' ? fitScale : prev) + 0.15) * 100) / 100)
                )
              }
              className="p-1.5 text-[#57534e] hover:text-[#1c1917]"
              title="Zoom in"
            >
              <ZoomIn className="w-3 h-3" />
            </button>
          </div>

          {healthIssues.length > 0 && (
            <button
              onClick={() => setOptionsOpen(true)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#fdf4ee]/90 backdrop-blur-md border border-[#ecc9b5] shadow-sm text-[11px] font-semibold text-[#9e3e1f]"
              title="Pre-print warnings"
            >
              <AlertTriangle className="w-3 h-3" />
              {healthIssues.length}
            </button>
          )}
          <button
            onClick={onBack}
            className="hidden sm:inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#fffefc]/85 backdrop-blur-md border border-[#d6d0c4]/80 hover:bg-white shadow-sm text-[11px] font-medium text-[#1c1917]"
          >
            <ArrowLeft className="w-3 h-3" /> Editor
          </button>
          <button
            onClick={onGoToOmr}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f8ede8]/90 backdrop-blur-md border border-[#e6c4b5] hover:bg-[#f2dfd6] shadow-sm text-[11px] font-semibold text-[#b44c2a]"
          >
            <Grid className="w-3 h-3" /> OMR
          </button>
        </div>
      </div>

      {/* LIVE FULL-BLEED PINCH-ZOOMABLE PAPER PREVIEW */}
      <ZoomablePreviewViewport
        scaleMode={scaleMode}
        fitScale={fitScale}
        onScaleChange={setScaleMode}
        className="w-full flex-1 px-2.5 sm:px-6 pt-3 pb-4 print-reset"
      >
        {pagesPerSheet === 2 && (
          <div className="flex flex-col items-center gap-6 print:hidden">
            {isBuildingPreview && (
              <span className="px-3 py-1 rounded-full bg-[#fffefc]/80 backdrop-blur text-[11px] font-medium text-[#b44c2a] border border-[#e6c4b5]">
                Updating 2-per-sheet preview...
              </span>
            )}
            {twoUpPairs.map(([a, b, label], idx) => (
              <div key={idx} className="w-full flex flex-col items-center gap-1.5">
                <span className="text-[11px] font-medium text-[#57534e] tabular-nums">
                  Sheet {idx + 1} of {twoUpPairs.length} — {label}
                </span>
                <div
                  className="bg-white border border-[#c7c0b2] shadow-xl p-2.5 sm:p-3 flex gap-2.5 w-full transition-all"
                  style={{
                    maxWidth: sheetOrientation === 'landscape' ? '920px' : '560px',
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
        )}

        {/* Normal 1-per-sheet live stack (kept mounted invisibly for 2-up capture) */}
        <div
          className={
            pagesPerSheet === 2
              ? 'fixed left-[-99999px] top-0 pointer-events-none opacity-0 print:static print:opacity-100 print:pointer-events-auto'
              : 'w-full print-reset'
          }
        >
          <A4PaperPreview
            paper={displayedPaper}
            scale={scaleMode}
            maxFitScale={0.96}
            showAnswerKey={activeView === 'answer-key'}
            onPageCountChange={setPageCount}
            onFitScaleChange={setFitScale}
            exportContainerId="printable-exam-paper"
          />
        </div>
      </ZoomablePreviewViewport>

      {/* FLOATING TRANSLUCENT GLASS CONTROL DOCK (Balanced 2-row on mobile, 1-row on desktop!) */}
      <div className="fixed bottom-[calc(10px+env(safe-area-inset-bottom))] sm:bottom-5 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-20px)] max-w-[920px] flex flex-col items-center gap-2 print:hidden">
        {/* Expandable Glass Options Popover */}
        {optionsOpen && (
          <div className="w-full max-w-[680px] rounded-2xl bg-[#fffefc]/82 backdrop-blur-xl border border-white/80 shadow-[0_14px_40px_-10px_rgba(28,25,23,0.22)] p-4 text-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#d6d0c4]/60">
              <span className="font-semibold text-[#1c1917]">Sheet Layout &amp; Export Options</span>
              <button
                onClick={() => setOptionsOpen(false)}
                className="p-0.5 text-[#57534e] hover:text-[#1c1917]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {healthIssues.length > 0 && (
              <div className="px-3 py-2 rounded-lg bg-[#fdf4ee]/90 border border-[#ecc9b5] text-[11px] text-[#7c2d12]">
                <span className="font-semibold">Pre-print check:</span>{' '}
                {healthIssues.map((i) => i.message).join(' · ')}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Set A/B/C/D */}
              <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#57534e] block">
                  Paper Set (Shuffled)
                </span>
                <div className="inline-flex bg-[#f0ece3]/90 p-0.5 rounded-lg border border-[#d6d0c4]/70">
                  {(['original', 'A', 'B', 'C', 'D'] as const).map((code) => (
                    <button
                      key={code}
                      onClick={() => setActiveSet(code)}
                      className={`px-2 py-1 rounded text-[11px] font-medium ${
                        activeSet === code
                          ? 'bg-white text-[#1c1917] shadow-sm'
                          : 'text-[#57534e] hover:text-[#1c1917]'
                      }`}
                    >
                      {code === 'original' ? 'Orig' : code}
                    </button>
                  ))}
                </div>
              </div>

              {/* Low-ink toggle */}
              <div className="flex items-center">
                <label className="inline-flex items-center gap-2 cursor-pointer text-[#1c1917] font-medium">
                  <input
                    type="checkbox"
                    checked={lowInkOverride}
                    onChange={(e) => setLowInkOverride(e.target.checked)}
                    className="w-4 h-4 accent-[#1b365d]"
                  />
                  <span>Low-Ink B&amp;W (Photocopy-Safe)</span>
                </label>
              </div>

              {/* 2-up layout details */}
              {pagesPerSheet === 2 && (
                <>
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#57534e] block">
                      2-Per-Sheet Arrangement
                    </span>
                    <div className="inline-flex bg-[#f0ece3]/90 p-0.5 rounded-lg border border-[#d6d0c4]/70">
                      <button
                        onClick={() => handleSetArrangement('side-by-side')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium ${
                          twoUpArrangement === 'side-by-side'
                            ? 'bg-[#2d6a4f] text-white'
                            : 'text-[#57534e]'
                        }`}
                      >
                        <Columns2 className="w-3 h-3" /> Side by Side
                      </button>
                      <button
                        onClick={() => handleSetArrangement('top-bottom')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium ${
                          twoUpArrangement === 'top-bottom'
                            ? 'bg-[#2d6a4f] text-white'
                            : 'text-[#57534e]'
                        }`}
                      >
                        <Rows2 className="w-3 h-3" /> Top &amp; Bottom
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#57534e] block">
                      Pair Mode
                    </span>
                    <select
                      value={twoUpContentMode}
                      onChange={(e) => setTwoUpContentMode(e.target.value as TwoUpContentMode)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#d6d0c4] bg-white/90 text-[11px]"
                    >
                      <option value="duplicate">2× Same Page (cut copies)</option>
                      <option value="consecutive">Page 1 + Page 2</option>
                    </select>
                  </div>
                </>
              )}
            </div>

            {/* Secondary exports */}
            <div className="pt-2.5 border-t border-[#d6d0c4]/60 flex flex-wrap items-center gap-2">
              {onSaveToCloud && (
                <button
                  onClick={() => {
                    setOptionsOpen(false);
                    onSaveToCloud();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1b365d] hover:bg-[#142847] text-white text-[11px] font-semibold"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  Save to Cloud (Phone ↔ PC)
                </button>
              )}

              <button
                onClick={handleDownloadTeacherPack}
                disabled={isBundling || isExportingPdf}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#d6d0c4] bg-white/90 hover:bg-white text-[#1c1917] text-[11px] font-medium disabled:opacity-50"
              >
                <Package className="w-3.5 h-3.5" />
                {isBundling ? 'Bundling...' : 'Teacher Pack (Paper + Key)'}
              </button>

              <button
                onClick={handleExportJson}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#d6d0c4] bg-white/90 hover:bg-white text-[#44403c] text-[11px] font-medium"
              >
                <Save className="w-3.5 h-3.5" />
                {hasSavedJson ? 'Saved!' : 'Backup JSON'}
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
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#d6d0c4] bg-white/90 hover:bg-white text-[#44403c] text-[11px] font-medium"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Restore JSON
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Primary Translucent Frosted Floating Pill Bar */}
        <div className="w-full rounded-2xl bg-[#fffefc]/82 backdrop-blur-xl border border-white/85 shadow-[0_12px_36px_-8px_rgba(28,25,23,0.24)] p-2.5 sm:px-3 sm:py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          {/* Row 1 (mobile) / Left (desktop): View + Sheet quick controls */}
          <div className="flex items-center justify-between sm:justify-start gap-1.5 w-full sm:w-auto">
            <div className="inline-flex bg-[#e9e4da]/85 p-0.5 rounded-lg">
              <button
                onClick={() => setActiveView('paper')}
                className={`px-2.5 py-1.5 sm:py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  activeView === 'paper' ? 'bg-white text-[#1c1917] shadow-sm' : 'text-[#57534e]'
                }`}
              >
                Paper
              </button>
              <button
                onClick={() => setActiveView('answer-key')}
                className={`px-2.5 py-1.5 sm:py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  activeView === 'answer-key'
                    ? 'bg-white text-[#1c1917] shadow-sm'
                    : 'text-[#57534e]'
                }`}
              >
                Key
              </button>
            </div>

            <div className="inline-flex bg-[#e9e4da]/85 p-0.5 rounded-lg">
              <button
                onClick={() => handleSetPagesPerSheet(1)}
                className={`px-2.5 sm:px-2 py-1.5 sm:py-1 rounded-md text-[11px] font-semibold ${
                  pagesPerSheet === 1 ? 'bg-[#1b365d] text-white' : 'text-[#57534e]'
                }`}
                title="1 page per sheet"
              >
                1-up
              </button>
              <button
                onClick={() => handleSetPagesPerSheet(2)}
                className={`px-2.5 sm:px-2 py-1.5 sm:py-1 rounded-md text-[11px] font-semibold ${
                  pagesPerSheet === 2 ? 'bg-[#1b365d] text-white' : 'text-[#57534e]'
                }`}
                title="2 pages per sheet"
              >
                2-up
              </button>
            </div>

            <div className="hidden sm:inline-flex bg-[#e9e4da]/85 p-0.5 rounded-lg">
              <button
                onClick={() => setSheetOrientation('portrait')}
                className={`px-2 py-1 rounded-md text-[11px] font-medium ${
                  sheetOrientation === 'portrait' ? 'bg-white text-[#1c1917] shadow-sm' : 'text-[#57534e]'
                }`}
              >
                Vert
              </button>
              <button
                onClick={() => setSheetOrientation('landscape')}
                className={`px-2 py-1 rounded-md text-[11px] font-medium ${
                  sheetOrientation === 'landscape' ? 'bg-white text-[#1c1917] shadow-sm' : 'text-[#57534e]'
                }`}
              >
                Horiz
              </button>
            </div>

            <button
              onClick={() => setOptionsOpen((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                optionsOpen
                  ? 'bg-[#1c1917] border-[#1c1917] text-white'
                  : 'bg-white/90 border-[#d6d0c4] text-[#1c1917] hover:bg-white'
              }`}
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>Options</span>
              <ChevronDown
                className={`w-3 h-3 transition-transform ${optionsOpen ? 'rotate-180' : ''}`}
              />
            </button>
          </div>

          {/* Row 2 (mobile, equal full-width pair) / Right (desktop): Primary Exports */}
          <div className="flex items-center gap-2 sm:gap-1.5 w-full sm:w-auto sm:ml-auto">
            <button
              onClick={() => handleDocxExport(activeView === 'answer-key')}
              disabled={isExportingDocx}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#d6d0c4]/80 bg-white/80 hover:bg-white text-[#1c1917] text-[11px] font-medium disabled:opacity-50"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>{isExportingDocx ? '...' : 'DOCX'}</span>
            </button>

            <button
              onClick={() => handleDirectPdfDownload()}
              disabled={isExportingPdf || isBundling}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 sm:py-1.5 rounded-xl sm:rounded-lg border border-[#d6d0c4] bg-white hover:bg-[#faf8f4] text-[#1c1917] text-xs sm:text-[11px] font-semibold disabled:opacity-50"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isExportingPdf ? 'Saving...' : 'PDF'}</span>
            </button>

            <button
              onClick={handlePrint}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2 sm:py-1.5 rounded-xl sm:rounded-lg bg-[#1b365d] hover:bg-[#142847] text-white text-xs sm:text-[11px] font-semibold shadow-sm"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
