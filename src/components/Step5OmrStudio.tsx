'use client';

import React, { useState, useRef, useEffect } from 'react';
import { ExamPaper, OmrConfig, OmrScanRecord } from '@/types/exam';
import { OmrSheetPrintable } from './OmrSheetPrintable';
import {
  scanOmrImage,
  gradeOmrResults,
  generateDemoOmrSheetDataUrl,
  exportOmrResultsCsv,
} from '@/lib/omr-engine';
import { downloadExamAsPdf } from '@/lib/pdf-export';
import {
  Printer,
  FileText,
  Upload,
  Camera,
  ScanLine,
  Download,
  RefreshCw,
  Trash2,
  X,
  CheckCircle2,
  AlertTriangle,
  Eye,
  Play,
} from 'lucide-react';

interface Step5OmrStudioProps {
  paper: ExamPaper;
  onUpdateOmrConfig: (config: OmrConfig) => void;
  onBack: () => void;
}

const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E'];

function extractInitialOmrFromPaper(paper: ExamPaper): OmrConfig {
  const mcqs = paper.sections.flatMap((s) => s.questions.filter((q) => q.type === 'mcq'));
  const answerKey: Record<number, string> = {};
  mcqs.forEach((q, idx) => {
    const num = idx + 1;
    if (q.answerHint) {
      const m = q.answerHint.match(/\(?([A-Ea-e])\)?/);
      if (m) answerKey[num] = m[1].toUpperCase();
    }
  });
  return {
    enabled: true,
    questionCount: Math.max(10, Math.min(100, mcqs.length >= 4 ? mcqs.length : 20)),
    optionCount: 4,
    marksPerCorrect: mcqs[0]?.marks || 1,
    negativeMarks: 0,
    answerKey,
    sheetTitle: `${paper.template.examTitle} — OMR Answer Sheet`,
  };
}

export const Step5OmrStudio: React.FC<Step5OmrStudioProps> = ({
  paper,
  onUpdateOmrConfig,
  onBack,
}) => {
  const [tab, setTab] = useState<'config' | 'print' | 'scan'>('config');
  const [config, setConfig] = useState<OmrConfig>(
    () => paper.omr || extractInitialOmrFromPaper(paper)
  );
  const [showKeyOnSheet, setShowKeyOnSheet] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  // Scanning state
  const [scans, setScans] = useState<OmrScanRecord[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [selectedScanId, setSelectedScanId] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  // Live USB / Document camera / webcam scanner modal
  const [cameraOpen, setCameraOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Optional local TWAIN/WIA scanner bridge endpoint
  const [bridgeUrl, setBridgeUrl] = useState('http://localhost:8080/scan');
  const [showBridgePanel, setShowBridgePanel] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const mobileCameraInputRef = useRef<HTMLInputElement>(null);

  const commitConfig = (next: OmrConfig) => {
    setConfig(next);
    onUpdateOmrConfig(next);
    // Re-grade existing scans immediately when answer key or marking scheme changes
    setScans((prev) =>
      prev.map((rec) => {
        const cloned = rec.results.map((r) => ({ ...r }));
        const summary = gradeOmrResults(cloned, next);
        return { ...rec, results: cloned, ...summary };
      })
    );
  };

  const handleSyncFromPaper = () => {
    const synced = extractInitialOmrFromPaper(paper);
    commitConfig(synced);
  };

  const setKeyOption = (qNum: number, opt: string) => {
    const nextKey = { ...config.answerKey };
    if (nextKey[qNum] === opt) delete nextKey[qNum];
    else nextKey[qNum] = opt;
    commitConfig({ ...config, answerKey: nextKey });
  };

  const handlePrintSheet = () => {
    const prevTitle = document.title;
    document.title = `${paper.template.institution.name}_OMR_Sheet`.replace(/[^a-zA-Z0-9_\-]/g, '_');
    window.print();
    setTimeout(() => {
      document.title = prevTitle;
    }, 1500);
  };

  const handleDownloadOmrPdf = async () => {
    try {
      setIsExportingPdf(true);
      await downloadExamAsPdf(
        `${paper.template.institution.name}_OMR_Sheet`,
        'printable-omr-sheet'
      );
    } catch (err) {
      console.error(err);
      handlePrintSheet();
    } finally {
      setIsExportingPdf(false);
    }
  };

  const processFiles = async (files: FileList | File[]) => {
    setScanError(null);
    setIsScanning(true);
    try {
      const list = Array.from(files).filter((f) => f.type.startsWith('image/'));
      if (list.length === 0) {
        setScanError('Please select PNG, JPG, or WebP image files of the filled OMR sheet.');
        return;
      }

      const added: OmrScanRecord[] = [];
      for (const file of list) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
          reader.readAsDataURL(file);
        });
        const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
        const record = await scanOmrImage(dataUrl, config, {
          studentName: cleanName || `Student ${scans.length + added.length + 1}`,
          rollNo: '',
          sourceName: file.name,
        });
        added.push(record);
      }
      setScans((prev) => [...added, ...prev]);
      if (added[0]) setSelectedScanId(added[0].id);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Failed to scan image.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleDemoScan = async () => {
    setScanError(null);
    setIsScanning(true);
    try {
      const demo = generateDemoOmrSheetDataUrl(
        config,
        paper.template.institution.name,
        paper.template.examTitle
      );
      const record = await scanOmrImage(demo.dataUrl, config, {
        studentName: demo.studentName,
        rollNo: demo.rollNo,
        sourceName: 'demo-sheet.png',
      });
      setScans((prev) => [record, ...prev]);
      setSelectedScanId(record.id);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Demo scan failed.');
    } finally {
      setIsScanning(false);
    }
  };

  const openCameraScanner = async () => {
    setScanError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setScanError('Camera access is not supported in this browser. Use Upload instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setScanError(
        'Could not open camera/document scanner. Check browser permission or use Upload OMR Image.'
      );
    }
  };

  const closeCameraScanner = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const captureCameraFrame = async () => {
    const video = videoRef.current;
    if (!video) return;
    const c = document.createElement('canvas');
    c.width = video.videoWidth || 1280;
    c.height = video.videoHeight || 720;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, c.width, c.height);
    const dataUrl = c.toDataURL('image/jpeg', 0.94);
    closeCameraScanner();

    setIsScanning(true);
    try {
      const record = await scanOmrImage(dataUrl, config, {
        studentName: `Scanned Student ${scans.length + 1}`,
        rollNo: '',
        sourceName: 'camera-capture.jpg',
      });
      setScans((prev) => [record, ...prev]);
      setSelectedScanId(record.id);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Scan failed.');
    } finally {
      setIsScanning(false);
    }
  };

  const fetchFromScannerBridge = async () => {
    setScanError(null);
    setIsScanning(true);
    try {
      const res = await fetch(bridgeUrl, { method: 'GET' });
      if (!res.ok) throw new Error(`Scanner bridge returned HTTP ${res.status}`);
      const contentType = res.headers.get('content-type') || '';
      let dataUrl = '';
      if (contentType.startsWith('image/')) {
        const blob = await res.blob();
        dataUrl = await new Promise<string>((resolve) => {
          const r = new FileReader();
          r.onload = () => resolve(r.result as string);
          r.readAsDataURL(blob);
        });
      } else {
        const json = await res.json();
        dataUrl = json.image || json.dataUrl || '';
      }
      if (!dataUrl) throw new Error('Scanner bridge did not return an image.');
      const record = await scanOmrImage(dataUrl, config, {
        studentName: `Scanner Sheet ${scans.length + 1}`,
        rollNo: '',
        sourceName: 'flatbed-scanner.png',
      });
      setScans((prev) => [record, ...prev]);
      setSelectedScanId(record.id);
    } catch {
      setScanError(
        `No local scanner service responded at ${bridgeUrl}. Standard browsers cannot directly trigger USB TWAIN/WIA flatbed drivers without a local bridge app — use "Camera / Doc Cam" or scan to folder and "Upload OMR Sheet(s)".`
      );
    } finally {
      setIsScanning(false);
    }
  };

  const overrideDetection = (scanId: string, qNum: number, newOpt: string | null) => {
    setScans((prev) =>
      prev.map((rec) => {
        if (rec.id !== scanId) return rec;
        const nextResults = rec.results.map((r) =>
          r.questionNumber === qNum ? { ...r, detectedOption: newOpt } : { ...r }
        );
        const summary = gradeOmrResults(nextResults, config);
        return { ...rec, results: nextResults, ...summary };
      })
    );
  };

  const updateScanMeta = (scanId: string, fields: { studentName?: string; rollNo?: string }) => {
    setScans((prev) => prev.map((r) => (r.id === scanId ? { ...r, ...fields } : r)));
  };

  const deleteScan = (scanId: string) => {
    setScans((prev) => prev.filter((r) => r.id !== scanId));
    if (selectedScanId === scanId) setSelectedScanId(null);
  };

  const selectedScan = scans.find((s) => s.id === selectedScanId) || null;
  const keyedCount = Object.keys(config.answerKey).length;
  const activeOptionKeys = OPTION_KEYS.slice(0, config.optionCount);

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-20 md:pb-12 print-reset">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#e2e2dc] print:hidden">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1c1917]">
            OMR Sheet &amp; Auto-Grading
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Print a bubble sheet with alignment markers, then scan or upload student sheets for instant scoring.
          </p>
        </div>
        <button
          onClick={onBack}
          className="self-start sm:self-auto px-3.5 py-2 rounded-md border border-[#d4d4cc] bg-white hover:bg-[#f4f4f1] text-xs font-medium text-neutral-700"
        >
          Back to Paper Export
        </button>
      </div>

      {/* Sub-tab bar */}
      <div className="flex items-center border-b border-[#e2e2dc] gap-1 overflow-x-auto print:hidden">
        {(
          [
            { id: 'config', label: `1. Setup & Answer Key (${keyedCount}/${config.questionCount})` },
            { id: 'print', label: '2. Print OMR Sheet' },
            { id: 'scan', label: `3. Scan & Results (${scans.length})` },
          ] as const
        ).map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`relative px-4 py-2.5 text-xs sm:text-[13px] whitespace-nowrap transition-colors ${
                active ? 'text-[#1b365d] font-semibold' : 'text-neutral-500 hover:text-neutral-900 font-medium'
              }`}
            >
              {t.label}
              {active && <span className="absolute bottom-0 left-2 right-2 h-[2px] bg-[#1b365d]" />}
            </button>
          );
        })}
      </div>

      {/* TAB 1: CONFIG & ANSWER KEY */}
      {tab === 'config' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 print:hidden">
          {/* Config panel */}
          <div className="bg-white rounded-lg border border-[#e2e2dc] p-4 sm:p-5 space-y-4 h-fit">
            <div className="flex items-center justify-between pb-2.5 border-b border-[#ecece6]">
              <h2 className="text-sm font-semibold text-neutral-900">Sheet Settings</h2>
              <button
                onClick={handleSyncFromPaper}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1b365d] hover:underline"
              >
                <RefreshCw className="w-3 h-3" /> Sync MCQs
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-neutral-600 uppercase tracking-wider mb-1">
                Sheet Title
              </label>
              <input
                type="text"
                value={config.sheetTitle || ''}
                onChange={(e) => commitConfig({ ...config, sheetTitle: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-[#d4d4cc] text-xs sm:text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-neutral-600 uppercase tracking-wider mb-1">
                  Questions
                </label>
                <select
                  value={config.questionCount}
                  onChange={(e) =>
                    commitConfig({ ...config, questionCount: parseInt(e.target.value, 10) })
                  }
                  className="w-full px-2.5 py-2 rounded-md border border-[#d4d4cc] text-sm bg-white tabular-nums"
                >
                  {[10, 15, 20, 25, 30, 40, 50, 60, 80, 100].map((n) => (
                    <option key={n} value={n}>
                      {n} questions
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-neutral-600 uppercase tracking-wider mb-1">
                  Options
                </label>
                <select
                  value={config.optionCount}
                  onChange={(e) =>
                    commitConfig({
                      ...config,
                      optionCount: parseInt(e.target.value, 10) as 4 | 5,
                    })
                  }
                  className="w-full px-2.5 py-2 rounded-md border border-[#d4d4cc] text-sm bg-white"
                >
                  <option value={4}>A – D (4)</option>
                  <option value={5}>A – E (5)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-neutral-600 uppercase tracking-wider mb-1">
                  Marks / Correct
                </label>
                <input
                  type="number"
                  min={0.25}
                  step={0.25}
                  value={config.marksPerCorrect}
                  onChange={(e) =>
                    commitConfig({
                      ...config,
                      marksPerCorrect: Math.max(0, parseFloat(e.target.value) || 0),
                    })
                  }
                  className="w-full px-2.5 py-2 rounded-md border border-[#d4d4cc] text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-neutral-600 uppercase tracking-wider mb-1">
                  Negative / Wrong
                </label>
                <input
                  type="number"
                  min={0}
                  step={0.25}
                  value={config.negativeMarks}
                  onChange={(e) =>
                    commitConfig({
                      ...config,
                      negativeMarks: Math.max(0, parseFloat(e.target.value) || 0),
                    })
                  }
                  className="w-full px-2.5 py-2 rounded-md border border-[#d4d4cc] text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-[#ecece6] text-xs text-neutral-600 space-y-1 tabular-nums">
              <div className="flex justify-between">
                <span>Max Possible Score</span>
                <strong className="text-neutral-900">
                  {config.questionCount * config.marksPerCorrect}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Answer Key Filled</span>
                <strong className="text-neutral-900">
                  {keyedCount} / {config.questionCount}
                </strong>
              </div>
            </div>

            <button
              onClick={() => setTab('print')}
              className="w-full py-2.5 rounded-md bg-[#1b365d] hover:bg-[#142847] text-white text-xs font-medium"
            >
              Preview Printable OMR Sheet
            </button>
          </div>

          {/* Interactive Answer Key Grid */}
          <div className="lg:col-span-2 bg-white rounded-lg border border-[#e2e2dc] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#ecece6]">
              <div>
                <h2 className="text-sm font-semibold text-neutral-900">Master Answer Key</h2>
                <p className="text-xs text-neutral-500">
                  Click the correct option bubble for each question.
                </p>
              </div>
              <button
                onClick={() => commitConfig({ ...config, answerKey: {} })}
                className="text-xs text-neutral-500 hover:text-red-700"
              >
                Clear key
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-5 gap-y-2 max-h-[540px] overflow-y-auto pr-1">
              {Array.from({ length: config.questionCount }, (_, i) => i + 1).map((qNum) => {
                const selected = config.answerKey[qNum];
                return (
                  <div
                    key={qNum}
                    className="flex items-center justify-between py-1 border-b border-[#f0f0ec]"
                  >
                    <span className="text-xs font-semibold text-neutral-700 tabular-nums w-7">
                      {qNum}.
                    </span>
                    <div className="flex items-center gap-1.5">
                      {activeOptionKeys.map((opt) => {
                        const isSel = selected === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setKeyOption(qNum, opt)}
                            className={`w-7 h-7 rounded-full text-[11px] font-semibold border transition-colors ${
                              isSel
                                ? 'bg-[#1b365d] border-[#1b365d] text-white'
                                : 'bg-white border-[#c8c8bf] text-neutral-700 hover:border-[#1b365d]'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PRINT OMR SHEET */}
      {tab === 'print' && (
        <div className="space-y-4 print-reset">
          <div className="bg-white rounded-lg border border-[#e2e2dc] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
            <div className="inline-flex bg-[#f0f0ec] p-0.5 rounded-md border border-[#e2e2dc] self-start">
              <button
                onClick={() => setShowKeyOnSheet(false)}
                className={`px-3 py-1.5 rounded text-xs font-medium ${
                  !showKeyOnSheet ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600'
                }`}
              >
                Blank Student Sheet
              </button>
              <button
                onClick={() => setShowKeyOnSheet(true)}
                className={`px-3 py-1.5 rounded text-xs font-medium ${
                  showKeyOnSheet ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600'
                }`}
              >
                Master Key Sheet
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handlePrintSheet}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#1b365d] hover:bg-[#142847] text-white text-xs font-medium"
              >
                <Printer className="w-3.5 h-3.5" />
                Print OMR Sheet
              </button>
              <button
                onClick={handleDownloadOmrPdf}
                disabled={isExportingPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#d4d4cc] bg-white hover:bg-[#f4f4f1] text-neutral-800 text-xs font-medium disabled:opacity-50"
              >
                <FileText className="w-3.5 h-3.5" />
                {isExportingPdf ? 'Saving...' : 'Download PDF'}
              </button>
              <button
                onClick={() => setTab('scan')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#d4d4cc] bg-white hover:bg-[#f4f4f1] text-[#1b365d] text-xs font-medium"
              >
                <ScanLine className="w-3.5 h-3.5" />
                Scan Filled Sheets
              </button>
            </div>
          </div>

          <div className="drafting-desk rounded-lg border border-[#d6d0c4] p-3 sm:p-6 print-reset">
            <OmrSheetPrintable
              template={paper.template}
              config={config}
              scale="fit"
              maxFitScale={1}
              showAnswerKeyOverlay={showKeyOnSheet}
              containerId="printable-omr-sheet"
            />
          </div>
        </div>
      )}

      {/* TAB 3: SCAN & RESULTS */}
      {tab === 'scan' && (
        <div className="space-y-5 print:hidden">
          {/* Input options */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragOver(false);
              if (e.dataTransfer.files?.length) processFiles(e.dataTransfer.files);
            }}
            className={`bg-white rounded-lg border-2 border-dashed p-5 sm:p-6 transition-colors ${
              isDragOver ? 'border-[#1b365d] bg-[#f0f4f8]' : 'border-[#c8c8bf]'
            }`}
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-neutral-900">
                  Import or Scan Filled OMR Sheets
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Drag &amp; drop one or multiple scanned sheet images (PNG, JPG), capture with a camera/document scanner, or fetch from a local scanner bridge.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => {
                    if (e.target.files?.length) processFiles(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
                <input
                  ref={mobileCameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => {
                    if (e.target.files?.length) processFiles(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />

                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isScanning}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#1b365d] hover:bg-[#142847] text-white text-xs font-medium disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload Sheet(s)
                </button>

                <button
                  onClick={() => {
                    const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
                    if (isMobile) mobileCameraInputRef.current?.click();
                    else openCameraScanner();
                  }}
                  disabled={isScanning}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#d4d4cc] bg-white hover:bg-[#f4f4f1] text-neutral-800 text-xs font-medium"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Camera / Doc Cam
                </button>

                <button
                  onClick={() => setShowBridgePanel((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#d4d4cc] bg-white hover:bg-[#f4f4f1] text-neutral-800 text-xs font-medium"
                >
                  <ScanLine className="w-3.5 h-3.5" />
                  Scanner Bridge
                </button>

                <button
                  onClick={handleDemoScan}
                  disabled={isScanning}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#e2e2dc] bg-[#fafaf8] hover:bg-[#f0f0ec] text-neutral-700 text-xs font-medium"
                  title="Generate a sample filled sheet and run optical detection"
                >
                  <Play className="w-3 h-3" />
                  Try Demo Scan
                </button>
              </div>
            </div>

            {/* Optional Local Flatbed Scanner Bridge */}
            {showBridgePanel && (
              <div className="mt-4 pt-4 border-t border-[#ecece6] flex flex-col sm:flex-row sm:items-center gap-2.5 text-xs">
                <span className="text-neutral-600 font-medium whitespace-nowrap">
                  Local Scanner URL:
                </span>
                <input
                  type="text"
                  value={bridgeUrl}
                  onChange={(e) => setBridgeUrl(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 rounded border border-[#d4d4cc] font-mono text-xs"
                />
                <button
                  onClick={fetchFromScannerBridge}
                  disabled={isScanning}
                  className="px-3.5 py-1.5 rounded bg-[#1b365d] text-white font-medium whitespace-nowrap"
                >
                  Fetch from Scanner
                </button>
              </div>
            )}

            {isScanning && (
              <p className="mt-3 text-xs font-medium text-[#1b365d]">
                Aligning fiducial markers and reading bubbles...
              </p>
            )}
            {scanError && (
              <div className="mt-3 px-3 py-2 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{scanError}</span>
              </div>
            )}
          </div>

          {/* Results Table */}
          {scans.length > 0 && (
            <div className="bg-white rounded-lg border border-[#e2e2dc] overflow-hidden">
              <div className="px-4 py-3 border-b border-[#ecece6] flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-neutral-900 tabular-nums">
                  Graded Results ({scans.length})
                </h3>
                <button
                  onClick={() => exportOmrResultsCsv(scans, paper.template.examTitle)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#d4d4cc] hover:bg-[#f4f4f1] text-xs font-medium text-neutral-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#fafaf8] border-b border-[#ecece6] text-neutral-500 uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">Student</th>
                      <th className="py-2.5 px-2 font-semibold">Roll No</th>
                      <th className="py-2.5 px-2 font-semibold text-right">Score</th>
                      <th className="py-2.5 px-2 font-semibold text-right">Correct</th>
                      <th className="py-2.5 px-2 font-semibold text-right">Wrong</th>
                      <th className="py-2.5 px-2 font-semibold text-right">Blank</th>
                      <th className="py-2.5 px-2 font-semibold text-right">Accuracy</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f0f0ec] tabular-nums">
                    {scans.map((rec) => {
                      const active = selectedScanId === rec.id;
                      return (
                        <tr
                          key={rec.id}
                          className={active ? 'bg-[#f4f6f9]' : 'hover:bg-[#fafaf8]'}
                        >
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={rec.studentName}
                              onChange={(e) =>
                                updateScanMeta(rec.id, { studentName: e.target.value })
                              }
                              className="w-36 sm:w-44 bg-transparent border-b border-transparent hover:border-[#d4d4cc] focus:border-[#1b365d] focus:outline-none font-medium text-neutral-900"
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="text"
                              value={rec.rollNo}
                              onChange={(e) => updateScanMeta(rec.id, { rollNo: e.target.value })}
                              placeholder="—"
                              className="w-20 bg-transparent border-b border-transparent hover:border-[#d4d4cc] focus:border-[#1b365d] focus:outline-none text-neutral-700"
                            />
                          </td>
                          <td className="py-2 px-2 text-right font-semibold text-neutral-900">
                            {rec.score} / {rec.maxScore}
                          </td>
                          <td className="py-2 px-2 text-right text-emerald-700 font-medium">
                            {rec.correctCount}
                          </td>
                          <td className="py-2 px-2 text-right text-red-700 font-medium">
                            {rec.wrongCount}
                          </td>
                          <td className="py-2 px-2 text-right text-neutral-500">
                            {rec.blankCount}
                          </td>
                          <td className="py-2 px-2 text-right font-medium text-neutral-800">
                            {rec.accuracy}%
                          </td>
                          <td className="py-2 px-3 text-right whitespace-nowrap">
                            <button
                              onClick={() => setSelectedScanId(rec.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#d4d4cc] bg-white hover:bg-[#f0f0ec] text-[11px] font-medium text-neutral-700 mr-1"
                            >
                              <Eye className="w-3 h-3" /> Audit
                            </button>
                            <button
                              onClick={() => deleteScan(rec.id)}
                              className="p-1 text-neutral-400 hover:text-red-700 align-middle"
                              aria-label="Delete scan"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Selected Scan Detailed Audit Overlay */}
          {selectedScan && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-6 bg-white rounded-lg border border-[#e2e2dc] overflow-hidden">
                <div className="px-3.5 py-2.5 border-b border-[#ecece6] flex items-center justify-between text-xs">
                  <span className="font-semibold text-neutral-800">
                    Optical Overlay — {selectedScan.studentName}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                      selectedScan.fiducialsFound ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {selectedScan.fiducialsFound ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" /> 4/4 markers aligned
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-3.5 h-3.5" /> Estimated bounds
                      </>
                    )}
                  </span>
                </div>
                {selectedScan.overlayDataUrl && (
                  <div className="p-3 bg-[#e8e8e2]">
                    <img
                      src={selectedScan.overlayDataUrl}
                      alt="Scanned OMR verification overlay"
                      className="w-full h-auto rounded border border-[#d4d4cc] bg-white"
                    />
                  </div>
                )}
                <div className="px-3.5 py-2 border-t border-[#ecece6] flex flex-wrap gap-3 text-[11px] text-neutral-600">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" /> Correct
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" /> Wrong
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" /> Multiple
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full border-2 border-[#1b365d] inline-block" /> Key answer
                  </span>
                </div>
              </div>

              <div className="lg:col-span-6 bg-white rounded-lg border border-[#e2e2dc] p-4 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-[#ecece6]">
                  <div>
                    <h4 className="text-sm font-semibold text-neutral-900">
                      Question-by-Question Review
                    </h4>
                    <p className="text-[11px] text-neutral-500">
                      Tap any option to manually override a faint or smudged mark.
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="text-base font-semibold text-neutral-900">
                      {selectedScan.score} / {selectedScan.maxScore}
                    </div>
                    <div className="text-[11px] text-neutral-500">
                      {selectedScan.accuracy}% accuracy
                    </div>
                  </div>
                </div>

                <div className="max-h-[460px] overflow-y-auto divide-y divide-[#f0f0ec] pr-1">
                  {selectedScan.results.map((r) => (
                    <div
                      key={r.questionNumber}
                      className="py-1.5 flex items-center justify-between gap-2 text-xs tabular-nums"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 font-semibold text-neutral-700">
                          {r.questionNumber}.
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${
                            r.status === 'correct'
                              ? 'bg-emerald-50 text-emerald-800'
                              : r.status === 'wrong'
                              ? 'bg-red-50 text-red-800'
                              : r.status === 'multiple'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-neutral-100 text-neutral-600'
                          }`}
                        >
                          {r.status}
                        </span>
                        {r.correctOption && (
                          <span className="text-[11px] text-neutral-400">
                            Key: {r.correctOption}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        {activeOptionKeys.map((opt) => {
                          const isDetected = r.detectedOption === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() =>
                                overrideDetection(
                                  selectedScan.id,
                                  r.questionNumber,
                                  isDetected ? null : opt
                                )
                              }
                              className={`w-6 h-6 rounded-full text-[10px] font-semibold border ${
                                isDetected
                                  ? r.status === 'correct'
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : r.status === 'wrong'
                                    ? 'bg-red-600 border-red-600 text-white'
                                    : 'bg-[#1b365d] border-[#1b365d] text-white'
                                  : 'border-[#d4d4cc] text-neutral-600 hover:border-neutral-800'
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Live Camera / USB Document Scanner Modal */}
      {cameraOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 print:hidden">
          <div className="bg-white rounded-lg max-w-xl w-full overflow-hidden border border-[#e2e2dc]">
            <div className="px-4 py-3 border-b border-[#ecece6] flex items-center justify-between">
              <span className="text-sm font-semibold text-neutral-900">
                Capture OMR Sheet from Camera / Scanner
              </span>
              <button onClick={closeCameraScanner} className="text-neutral-500 hover:text-neutral-900">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-black relative">
              <video ref={videoRef} playsInline muted className="w-full max-h-[60vh] object-contain" />
              <div className="pointer-events-none absolute inset-6 border-2 border-dashed border-white/60 rounded" />
            </div>
            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-xs text-neutral-500">
                Keep all 4 black corner squares visible inside the frame.
              </span>
              <button
                onClick={captureCameraFrame}
                className="px-4 py-2 rounded-md bg-[#1b365d] hover:bg-[#142847] text-white text-xs font-medium"
              >
                Capture &amp; Grade
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
