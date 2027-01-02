'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ExamPaper, OmrConfig, OmrScanRecord, PaperSetCode } from '@/types/exam';
import { OmrSheetPrintable } from './OmrSheetPrintable';
import { ZoomablePreviewViewport } from './ZoomablePreviewViewport';
import {
  scanOmrImage,
  gradeOmrResults,
  generateDemoOmrSheetDataUrl,
  exportOmrResultsCsv,
} from '@/lib/omr-engine';
import { downloadExamAsPdf } from '@/lib/pdf-export';
import { renderPdfPagesToImages } from '@/lib/file-import';
import { buildAllSetAnswerKeys } from '@/lib/set-shuffler';
import { downloadStudentReportCardPdf } from '@/lib/report-card';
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
  BarChart3,
  FileDown,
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
    setAnswerKeys: buildAllSetAnswerKeys(paper),
    showRollNoGrid: true,
    showSetCodeGrid: true,
    passPercentage: 33,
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
  const [sheetSetCode, setSheetSetCode] = useState<PaperSetCode | undefined>(undefined);
  const [omrScaleMode, setOmrScaleMode] = useState<'fit' | number>('fit');
  const [omrFitScale, setOmrFitScale] = useState<number>(0.65);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(true);

  // Scanning state
  const [scans, setScans] = useState<OmrScanRecord[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState<string>('');
  const [scanError, setScanError] = useState<string | null>(null);
  const [selectedScanId, setSelectedScanId] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  // Live USB / Document camera modal
  const [cameraOpen, setCameraOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Local TWAIN/WIA scanner bridge
  const [bridgeUrl, setBridgeUrl] = useState('http://localhost:8080/scan');
  const [showBridgePanel, setShowBridgePanel] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const mobileCameraInputRef = useRef<HTMLInputElement>(null);

  const commitConfig = (next: OmrConfig) => {
    setConfig(next);
    onUpdateOmrConfig(next);
    setScans((prev) =>
      prev.map((rec) => {
        const cloned = rec.results.map((r) => ({ ...r }));
        const summary = gradeOmrResults(cloned, next, rec.setCode);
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
    commitConfig({
      ...config,
      answerKey: nextKey,
      setAnswerKeys: { ...(config.setAnswerKeys || {}), A: nextKey },
    });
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
        `${paper.template.institution.name}_OMR_Sheet${sheetSetCode ? `_Set_${sheetSetCode}` : ''}`,
        'printable-omr-sheet',
        { pageSize: 'A4' }
      );
    } catch (err) {
      console.error(err);
      handlePrintSheet();
    } finally {
      setIsExportingPdf(false);
    }
  };

  /** Supports batch image uploads AND multi-page PDF files! */
  const processFiles = async (files: FileList | File[]) => {
    setScanError(null);
    setIsScanning(true);
    setScanProgress('');
    try {
      const all = Array.from(files);
      const valid = all.filter(
        (f) => f.type.startsWith('image/') || f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
      );
      if (valid.length === 0) {
        setScanError('Please select PNG, JPG, WebP images or a multi-page PDF of filled OMR sheets.');
        return;
      }

      const added: OmrScanRecord[] = [];
      for (const file of valid) {
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        if (isPdf) {
          setScanProgress(`Rendering pages from ${file.name}...`);
          const pages = await renderPdfPagesToImages(file);
          for (const p of pages) {
            setScanProgress(`Grading ${file.name} — Page ${p.pageNumber} of ${pages.length}...`);
            const record = await scanOmrImage(p.dataUrl, config, {
              studentName: `${file.name.replace(/\.pdf$/i, '')} p${p.pageNumber}`,
              rollNo: '',
              sourceName: `${file.name}#p${p.pageNumber}`,
            });
            added.push(record);
          }
        } else {
          setScanProgress(`Grading ${file.name}...`);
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
      }
      setScans((prev) => [...added, ...prev]);
      if (added[0]) setSelectedScanId(added[0].id);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Failed to scan uploaded sheets.');
    } finally {
      setIsScanning(false);
      setScanProgress('');
    }
  };

  const handleDemoScan = async (setCode: PaperSetCode = 'A') => {
    setScanError(null);
    setIsScanning(true);
    setScanProgress(`Generating & reading demo Set ${setCode} sheet...`);
    try {
      const demo = generateDemoOmrSheetDataUrl(
        config,
        paper.template.institution.name,
        paper.template.examTitle,
        setCode
      );
      const record = await scanOmrImage(demo.dataUrl, config, {
        studentName: demo.studentName,
        rollNo: demo.rollNo,
        sourceName: `demo-set-${setCode}.png`,
      });
      setScans((prev) => [record, ...prev]);
      setSelectedScanId(record.id);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Demo scan failed.');
    } finally {
      setIsScanning(false);
      setScanProgress('');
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
      setScanError('Could not open camera/document scanner. Check permission or use Upload.');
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
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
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
        `No local scanner service responded at ${bridgeUrl}. Standard browsers cannot directly trigger USB TWAIN/WIA flatbed drivers without a local helper bridge — use "Camera / Doc Cam" or scan sheets into a multi-page PDF and click "Upload Sheet(s) / PDF".`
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
        const summary = gradeOmrResults(nextResults, config, rec.setCode);
        return { ...rec, results: nextResults, ...summary };
      })
    );
  };

  const updateScanMeta = (
    scanId: string,
    fields: { studentName?: string; rollNo?: string; setCode?: PaperSetCode }
  ) => {
    setScans((prev) =>
      prev.map((r) => {
        if (r.id !== scanId) return r;
        const next = { ...r, ...fields };
        if (fields.setCode !== undefined) {
          const cloned = next.results.map((x) => ({ ...x }));
          const summary = gradeOmrResults(cloned, config, fields.setCode);
          return { ...next, results: cloned, ...summary };
        }
        return next;
      })
    );
  };

  const deleteScan = (scanId: string) => {
    setScans((prev) => prev.filter((r) => r.id !== scanId));
    if (selectedScanId === scanId) setSelectedScanId(null);
  };

  // Class Analytics computation
  const analytics = useMemo(() => {
    if (scans.length === 0) return null;
    const passPct = config.passPercentage ?? 33;
    const scores = scans.map((s) => s.score);
    const highest = Math.max(...scores);
    const lowest = Math.min(...scores);
    const avg = Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) / 100;
    const passed = scans.filter((s) => s.maxScore > 0 && (s.score / s.maxScore) * 100 >= passPct).length;
    const passRate = Math.round((passed / scans.length) * 100);

    // Question-wise correct rate
    const qStats: Array<{ qNum: number; correctPct: number; attempted: number }> = [];
    for (let q = 1; q <= config.questionCount; q++) {
      let correct = 0;
      let total = 0;
      scans.forEach((s) => {
        const res = s.results.find((r) => r.questionNumber === q);
        if (res && res.status !== 'no-key') {
          total++;
          if (res.status === 'correct') correct++;
        }
      });
      if (total > 0) {
        qStats.push({ qNum: q, correctPct: Math.round((correct / total) * 100), attempted: total });
      }
    }

    const hardest = [...qStats].sort((a, b) => a.correctPct - b.correctPct).slice(0, 6);
    return { highest, lowest, avg, passRate, passed, passPct, qStats, hardest };
  }, [scans, config.passPercentage, config.questionCount]);

  const selectedScan = scans.find((s) => s.id === selectedScanId) || null;
  const keyedCount = Object.keys(config.answerKey).length;
  const activeOptionKeys = OPTION_KEYS.slice(0, config.optionCount);

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-20 md:pb-12 print-reset">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#e0dbd1] print:hidden">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1c1917]">
            OMR Sheet &amp; Auto-Grading
          </h1>
          <p className="text-sm text-[#57534e] mt-0.5">
            Print a bubble sheet with Roll No &amp; Set Code grids, then scan images or multi-page PDFs for instant analytics.
          </p>
        </div>
        <button
          onClick={onBack}
          className="self-start sm:self-auto px-3.5 py-2 rounded-md border border-[#d6d0c4] bg-[#fffefc] hover:bg-[#e9e4da] text-xs font-medium text-[#44403c]"
        >
          Back to Paper Export
        </button>
      </div>

      {/* Sub-tab bar */}
      <div className="flex items-center border-b border-[#e0dbd1] gap-1 overflow-x-auto print:hidden">
        {(
          [
            { id: 'config', label: `1. Setup & Key (${keyedCount}/${config.questionCount})` },
            { id: 'print', label: '2. Print OMR Sheet' },
            { id: 'scan', label: `3. Scan & Analytics (${scans.length})` },
          ] as const
        ).map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`relative px-4 py-2.5 text-xs sm:text-[13px] whitespace-nowrap transition-colors ${
                active ? 'text-[#b44c2a] font-semibold' : 'text-[#78716c] hover:text-[#1c1917] font-medium'
              }`}
            >
              {t.label}
              {active && <span className="absolute bottom-0 left-2 right-2 h-[2px] bg-[#b44c2a]" />}
            </button>
          );
        })}
      </div>

      {/* TAB 1: CONFIG & ANSWER KEY */}
      {tab === 'config' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 print:hidden">
          <div className="bg-[#fffefc] rounded-lg border border-[#e0dbd1] p-4 sm:p-5 space-y-4 h-fit">
            <div className="flex items-center justify-between pb-2.5 border-b border-[#ece7dd]">
              <h2 className="text-sm font-semibold text-[#1c1917]">Sheet Settings</h2>
              <button
                onClick={handleSyncFromPaper}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#b44c2a] hover:underline"
              >
                <RefreshCw className="w-3 h-3" /> Sync MCQs &amp; Sets
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#57534e] uppercase tracking-wider mb-1">
                Sheet Title
              </label>
              <input
                type="text"
                value={config.sheetTitle || ''}
                onChange={(e) => commitConfig({ ...config, sheetTitle: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-[#d6d0c4] text-xs sm:text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#57534e] uppercase tracking-wider mb-1">
                  Questions
                </label>
                <select
                  value={config.questionCount}
                  onChange={(e) =>
                    commitConfig({ ...config, questionCount: parseInt(e.target.value, 10) })
                  }
                  className="w-full px-2.5 py-2 rounded-md border border-[#d6d0c4] text-sm bg-white tabular-nums"
                >
                  {[10, 15, 20, 25, 30, 40, 50, 60, 80, 100].map((n) => (
                    <option key={n} value={n}>
                      {n} questions
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#57534e] uppercase tracking-wider mb-1">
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
                  className="w-full px-2.5 py-2 rounded-md border border-[#d6d0c4] text-sm bg-white"
                >
                  <option value={4}>A – D (4)</option>
                  <option value={5}>A – E (5)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] font-semibold text-[#57534e] uppercase mb-1">
                  + Correct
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
                  className="w-full px-2 py-1.5 rounded-md border border-[#d6d0c4] text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-[#57534e] uppercase mb-1">
                  − Wrong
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
                  className="w-full px-2 py-1.5 rounded-md border border-[#d6d0c4] text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-[#57534e] uppercase mb-1">
                  Pass %
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={config.passPercentage ?? 33}
                  onChange={(e) =>
                    commitConfig({
                      ...config,
                      passPercentage: Math.max(1, Math.min(100, parseInt(e.target.value, 10) || 33)),
                    })
                  }
                  className="w-full px-2 py-1.5 rounded-md border border-[#d6d0c4] text-xs tabular-nums"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-[#ece7dd] space-y-2 text-xs text-[#44403c]">
              <label className="flex items-center justify-between cursor-pointer">
                <span>6-digit Roll No bubble grid</span>
                <input
                  type="checkbox"
                  checked={config.showRollNoGrid !== false}
                  onChange={(e) => commitConfig({ ...config, showRollNoGrid: e.target.checked })}
                  className="accent-[#b44c2a]"
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span>Set Code (A/B/C/D) bubbles</span>
                <input
                  type="checkbox"
                  checked={config.showSetCodeGrid !== false}
                  onChange={(e) => commitConfig({ ...config, showSetCodeGrid: e.target.checked })}
                  className="accent-[#b44c2a]"
                />
              </label>
            </div>

            <button
              onClick={() => setTab('print')}
              className="w-full py-2.5 rounded-md bg-[#b44c2a] hover:bg-[#963c1f] text-white text-xs font-medium"
            >
              Preview Printable OMR Sheet
            </button>
          </div>

          <div className="lg:col-span-2 bg-[#fffefc] rounded-lg border border-[#e0dbd1] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#ece7dd]">
              <div>
                <h2 className="text-sm font-semibold text-[#1c1917]">Master Answer Key (Set A / Default)</h2>
                <p className="text-xs text-[#78716c]">
                  Click the correct option bubble per question. Shuffled Set B/C/D keys sync automatically.
                </p>
              </div>
              <button
                onClick={() => commitConfig({ ...config, answerKey: {} })}
                className="text-xs text-[#78716c] hover:text-red-700"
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
                    className="flex items-center justify-between py-1 border-b border-[#f0ece3]"
                  >
                    <span className="text-xs font-semibold text-[#44403c] tabular-nums w-7">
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
                                ? 'bg-[#b44c2a] border-[#b44c2a] text-white'
                                : 'bg-white border-[#c7c0b2] text-[#44403c] hover:border-[#b44c2a]'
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
          <div className="bg-[#fffefc] rounded-lg border border-[#e0dbd1] p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 print:hidden">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex bg-[#f0ece3] p-0.5 rounded-md border border-[#e0dbd1]">
                <button
                  onClick={() => setShowKeyOnSheet(false)}
                  className={`px-3 py-1.5 rounded text-xs font-medium ${
                    !showKeyOnSheet ? 'bg-white text-[#1c1917] shadow-sm' : 'text-[#57534e]'
                  }`}
                >
                  Blank Student Sheet
                </button>
                <button
                  onClick={() => setShowKeyOnSheet(true)}
                  className={`px-3 py-1.5 rounded text-xs font-medium ${
                    showKeyOnSheet ? 'bg-white text-[#1c1917] shadow-sm' : 'text-[#57534e]'
                  }`}
                >
                  Master Key Sheet
                </button>
              </div>

              <select
                value={sheetSetCode || ''}
                onChange={(e) =>
                  setSheetSetCode((e.target.value || undefined) as PaperSetCode | undefined)
                }
                className="px-2.5 py-1.5 rounded-md border border-[#d6d0c4] text-xs bg-white"
              >
                <option value="">No pre-filled Set</option>
                <option value="A">Set A</option>
                <option value="B">Set B</option>
                <option value="C">Set C</option>
                <option value="D">Set D</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handlePrintSheet}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#b44c2a] hover:bg-[#963c1f] text-white text-xs font-medium"
              >
                <Printer className="w-3.5 h-3.5" />
                Print OMR Sheet
              </button>
              <button
                onClick={handleDownloadOmrPdf}
                disabled={isExportingPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#d6d0c4] bg-white hover:bg-[#e9e4da] text-[#1c1917] text-xs font-medium disabled:opacity-50"
              >
                <FileText className="w-3.5 h-3.5" />
                {isExportingPdf ? 'Saving...' : 'Download PDF'}
              </button>
              <button
                onClick={() => setTab('scan')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#d6d0c4] bg-white hover:bg-[#e9e4da] text-[#1b365d] text-xs font-medium"
              >
                <ScanLine className="w-3.5 h-3.5" />
                Scan Filled Sheets
              </button>
            </div>
          </div>

          <div className="bg-[#fffefc] rounded-lg border border-[#d6d0c4] overflow-hidden print-reset">
            <div className="px-3 py-1.5 border-b border-[#e0dbd1] bg-[#f8f5ef] flex items-center justify-between gap-2 text-[11px] print:hidden">
              <span className="text-[#57534e] font-medium truncate">
                Pinch with 2 fingers or use +/− to zoom
              </span>
              <div className="inline-flex items-center border border-[#d6d0c4] rounded bg-white flex-shrink-0">
                <button
                  onClick={() =>
                    setOmrScaleMode((prev) =>
                      Math.max(0.25, Math.round(((prev === 'fit' ? omrFitScale : prev) - 0.15) * 100) / 100)
                    )
                  }
                  className="px-2 py-0.5 text-[#57534e] hover:text-[#1c1917] font-bold"
                >
                  −
                </button>
                <button
                  onClick={() => setOmrScaleMode('fit')}
                  className="px-2 py-0.5 border-x border-[#e0dbd1] text-[10px] font-semibold tabular-nums text-[#b44c2a] min-w-[38px]"
                >
                  {omrScaleMode === 'fit'
                    ? 'Fit'
                    : `${Math.round((typeof omrScaleMode === 'number' ? omrScaleMode : omrFitScale) * 100)}%`}
                </button>
                <button
                  onClick={() =>
                    setOmrScaleMode((prev) =>
                      Math.min(3, Math.round(((prev === 'fit' ? omrFitScale : prev) + 0.15) * 100) / 100)
                    )
                  }
                  className="px-2 py-0.5 text-[#57534e] hover:text-[#1c1917] font-bold"
                >
                  +
                </button>
              </div>
            </div>

            <ZoomablePreviewViewport
              scaleMode={omrScaleMode}
              fitScale={omrFitScale}
              onScaleChange={setOmrScaleMode}
              className="drafting-desk p-2.5 sm:p-5 h-[68dvh] sm:h-[76dvh] print-reset"
            >
              <OmrSheetPrintable
                template={paper.template}
                config={config}
                setCode={sheetSetCode}
                scale={omrScaleMode}
                maxFitScale={1}
                showAnswerKeyOverlay={showKeyOnSheet}
                onFitScaleChange={setOmrFitScale}
                containerId="printable-omr-sheet"
              />
            </ZoomablePreviewViewport>
          </div>
        </div>
      )}

      {/* TAB 3: SCAN, RESULTS & ANALYTICS */}
      {tab === 'scan' && (
        <div className="space-y-5 print:hidden">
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
            className={`bg-[#fffefc] rounded-lg border-2 border-dashed p-5 sm:p-6 transition-colors ${
              isDragOver ? 'border-[#b44c2a] bg-[#f8ede8]' : 'border-[#c7c0b2]'
            }`}
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-[#1c1917]">
                  Import or Scan Filled OMR Sheets
                </h2>
                <p className="text-xs text-[#57534e] mt-0.5">
                  Upload batch PNG/JPG images or a <strong>multi-page PDF</strong> from an office feeder, capture via camera/doc cam, or fetch from a local scanner bridge.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,application/pdf,.pdf"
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
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#b44c2a] hover:bg-[#963c1f] text-white text-xs font-medium disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload Sheet(s) / PDF
                </button>

                <button
                  onClick={() => {
                    const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
                    if (isMobile) mobileCameraInputRef.current?.click();
                    else openCameraScanner();
                  }}
                  disabled={isScanning}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#d6d0c4] bg-white hover:bg-[#e9e4da] text-[#1c1917] text-xs font-medium"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Camera / Doc Cam
                </button>

                <button
                  onClick={() => setShowBridgePanel((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#d6d0c4] bg-white hover:bg-[#e9e4da] text-[#1c1917] text-xs font-medium"
                >
                  <ScanLine className="w-3.5 h-3.5" />
                  Scanner Bridge
                </button>

                <button
                  onClick={() => handleDemoScan('A')}
                  disabled={isScanning}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#e0dbd1] bg-[#faf8f4] hover:bg-[#e9e4da] text-[#44403c] text-xs font-medium"
                >
                  <Play className="w-3 h-3" />
                  Try Demo Scan
                </button>
              </div>
            </div>

            {showBridgePanel && (
              <div className="mt-4 pt-4 border-t border-[#ece7dd] space-y-2 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <span className="text-[#57534e] font-medium whitespace-nowrap">
                    Local Scanner Endpoint:
                  </span>
                  <input
                    type="text"
                    value={bridgeUrl}
                    onChange={(e) => setBridgeUrl(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded border border-[#d6d0c4] font-mono text-xs bg-white"
                  />
                  <button
                    onClick={fetchFromScannerBridge}
                    disabled={isScanning}
                    className="px-3.5 py-1.5 rounded bg-[#1b365d] text-white font-medium whitespace-nowrap"
                  >
                    Fetch Sheet
                  </button>
                </div>
                <p className="text-[11px] text-[#78716c]">
                  Connect any local WIA/TWAIN bridge script serving a scanned image (`image/png` or JSON <code>&#123; dataUrl &#125;</code>) at this localhost URL, or scan a stack to PDF and upload above.
                </p>
              </div>
            )}

            {isScanning && (
              <p className="mt-3 text-xs font-medium text-[#b44c2a]">
                {scanProgress || 'Aligning fiducial markers and reading bubbles...'}
              </p>
            )}
            {scanError && (
              <div className="mt-3 px-3 py-2 rounded-md bg-[#fdf4ee] border border-[#ecc9b5] text-xs text-[#9e3e1f] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{scanError}</span>
              </div>
            )}
          </div>

          {/* Class Analytics Panel */}
          {analytics && (
            <div className="bg-[#fffefc] rounded-lg border border-[#e0dbd1] overflow-hidden">
              <button
                onClick={() => setShowAnalytics((v) => !v)}
                className="w-full px-4 py-3 border-b border-[#ece7dd] bg-[#f8f5ef] flex items-center justify-between text-xs font-semibold text-[#1c1917]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <BarChart3 className="w-4 h-4 text-[#1b365d]" />
                  Class Analytics ({scans.length} graded)
                </span>
                <span className="text-[#78716c]">{showAnalytics ? 'Hide' : 'Show'}</span>
              </button>

              {showAnalytics && (
                <div className="p-4 space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center tabular-nums">
                    <div className="p-2.5 rounded-md bg-[#faf8f4] border border-[#ece7dd]">
                      <span className="text-[10px] font-semibold uppercase text-[#78716c] block">Students</span>
                      <span className="text-lg font-bold text-[#1c1917]">{scans.length}</span>
                    </div>
                    <div className="p-2.5 rounded-md bg-[#faf8f4] border border-[#ece7dd]">
                      <span className="text-[10px] font-semibold uppercase text-[#78716c] block">Highest</span>
                      <span className="text-lg font-bold text-[#2d6a4f]">{analytics.highest}</span>
                    </div>
                    <div className="p-2.5 rounded-md bg-[#faf8f4] border border-[#ece7dd]">
                      <span className="text-[10px] font-semibold uppercase text-[#78716c] block">Average</span>
                      <span className="text-lg font-bold text-[#1b365d]">{analytics.avg}</span>
                    </div>
                    <div className="p-2.5 rounded-md bg-[#faf8f4] border border-[#ece7dd]">
                      <span className="text-[10px] font-semibold uppercase text-[#78716c] block">Lowest</span>
                      <span className="text-lg font-bold text-[#b44c2a]">{analytics.lowest}</span>
                    </div>
                    <div className="p-2.5 rounded-md bg-[#faf8f4] border border-[#ece7dd] col-span-2 sm:col-span-1">
                      <span className="text-[10px] font-semibold uppercase text-[#78716c] block">
                        Pass (≥{analytics.passPct}%)
                      </span>
                      <span className="text-lg font-bold text-[#1c1917]">{analytics.passRate}%</span>
                    </div>
                  </div>

                  {analytics.hardest.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#57534e]">
                        Most Missed Questions (Lowest % Correct)
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {analytics.hardest.map((item) => (
                          <div key={item.qNum} className="space-y-1 text-xs tabular-nums">
                            <div className="flex justify-between">
                              <span className="font-semibold text-[#1c1917]">Q{item.qNum}</span>
                              <span className="text-[#57534e]">{item.correctPct}% correct</span>
                            </div>
                            <div className="h-2 rounded-full bg-[#ece7dd] overflow-hidden">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${item.correctPct}%`,
                                  backgroundColor:
                                    item.correctPct < 40
                                      ? '#b44c2a'
                                      : item.correctPct < 70
                                      ? '#1b365d'
                                      : '#2d6a4f',
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Results Table */}
          {scans.length > 0 && (
            <div className="bg-[#fffefc] rounded-lg border border-[#e0dbd1] overflow-hidden">
              <div className="px-4 py-3 border-b border-[#ece7dd] flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#1c1917] tabular-nums">
                  Graded Results ({scans.length})
                </h3>
                <button
                  onClick={() => exportOmrResultsCsv(scans, paper.template.examTitle)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#d6d0c4] hover:bg-[#e9e4da] text-xs font-medium text-[#1c1917]"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#f8f5ef] border-b border-[#ece7dd] text-[#78716c] uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">Student</th>
                      <th className="py-2.5 px-2 font-semibold">Roll No</th>
                      <th className="py-2.5 px-2 font-semibold">Set</th>
                      <th className="py-2.5 px-2 font-semibold text-right">Score</th>
                      <th className="py-2.5 px-2 font-semibold text-right">Right</th>
                      <th className="py-2.5 px-2 font-semibold text-right">Wrong</th>
                      <th className="py-2.5 px-2 font-semibold text-right">Acc.</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f0ece3] tabular-nums">
                    {scans.map((rec) => {
                      const active = selectedScanId === rec.id;
                      return (
                        <tr key={rec.id} className={active ? 'bg-[#f4f6f9]' : 'hover:bg-[#faf8f4]'}>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={rec.studentName}
                              onChange={(e) =>
                                updateScanMeta(rec.id, { studentName: e.target.value })
                              }
                              className="w-32 sm:w-40 bg-transparent border-b border-transparent hover:border-[#d6d0c4] focus:border-[#1b365d] focus:outline-none font-medium text-[#1c1917]"
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="text"
                              value={rec.rollNo}
                              onChange={(e) => updateScanMeta(rec.id, { rollNo: e.target.value })}
                              placeholder="—"
                              className="w-16 bg-transparent border-b border-transparent hover:border-[#d6d0c4] focus:border-[#1b365d] focus:outline-none text-[#44403c]"
                            />
                          </td>
                          <td className="py-2 px-2">
                            <select
                              value={rec.setCode || 'A'}
                              onChange={(e) =>
                                updateScanMeta(rec.id, {
                                  setCode: e.target.value as PaperSetCode,
                                })
                              }
                              className="bg-white border border-[#e0dbd1] rounded px-1 py-0.5 text-[11px]"
                            >
                              {(['A', 'B', 'C', 'D'] as PaperSetCode[]).map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2 px-2 text-right font-semibold text-[#1c1917]">
                            {rec.score} / {rec.maxScore}
                          </td>
                          <td className="py-2 px-2 text-right text-[#2d6a4f] font-medium">
                            {rec.correctCount}
                          </td>
                          <td className="py-2 px-2 text-right text-red-700 font-medium">
                            {rec.wrongCount}
                          </td>
                          <td className="py-2 px-2 text-right font-medium text-[#44403c]">
                            {rec.accuracy}%
                          </td>
                          <td className="py-2 px-3 text-right whitespace-nowrap">
                            <button
                              onClick={() => downloadStudentReportCardPdf(rec, paper.template, config)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#d6d0c4] bg-white hover:bg-[#e9e4da] text-[11px] font-medium text-[#1b365d] mr-1"
                              title="Download individual Student Report Card PDF"
                            >
                              <FileDown className="w-3 h-3" /> Report
                            </button>
                            <button
                              onClick={() => setSelectedScanId(rec.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#d6d0c4] bg-white hover:bg-[#e9e4da] text-[11px] font-medium text-[#44403c] mr-1"
                            >
                              <Eye className="w-3 h-3" /> Audit
                            </button>
                            <button
                              onClick={() => deleteScan(rec.id)}
                              className="p-1 text-[#a8a29e] hover:text-red-700 align-middle"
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
              <div className="lg:col-span-6 bg-[#fffefc] rounded-lg border border-[#e0dbd1] overflow-hidden">
                <div className="px-3.5 py-2.5 border-b border-[#ece7dd] flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#1c1917]">
                    Optical Overlay — {selectedScan.studentName}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                      selectedScan.fiducialsFound ? 'text-[#2d6a4f]' : 'text-[#b44c2a]'
                    }`}
                  >
                    {selectedScan.fiducialsFound ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" /> 4/4 markers
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-3.5 h-3.5" /> Estimated bounds
                      </>
                    )}
                  </span>
                </div>
                {selectedScan.overlayDataUrl && (
                  <div className="p-3 drafting-desk">
                    <img
                      src={selectedScan.overlayDataUrl}
                      alt="Scanned OMR verification overlay"
                      className="w-full h-auto rounded border border-[#d6d0c4] bg-white"
                    />
                  </div>
                )}
              </div>

              <div className="lg:col-span-6 bg-[#fffefc] rounded-lg border border-[#e0dbd1] p-4 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-[#ece7dd]">
                  <div>
                    <h4 className="text-sm font-semibold text-[#1c1917]">
                      Question-by-Question Review
                    </h4>
                    <p className="text-[11px] text-[#78716c]">
                      Tap any option to override. Set: <strong>{selectedScan.setCode || 'A'}</strong>
                      {selectedScan.detectedRollNo ? ` · Roll: ${selectedScan.detectedRollNo}` : ''}
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="text-base font-semibold text-[#1c1917]">
                      {selectedScan.score} / {selectedScan.maxScore}
                    </div>
                    <div className="text-[11px] text-[#78716c]">
                      {selectedScan.accuracy}% accuracy
                    </div>
                  </div>
                </div>

                <div className="max-h-[460px] overflow-y-auto divide-y divide-[#f0ece3] pr-1">
                  {selectedScan.results.map((r) => (
                    <div
                      key={r.questionNumber}
                      className="py-1.5 flex items-center justify-between gap-2 text-xs tabular-nums"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 font-semibold text-[#44403c]">
                          {r.questionNumber}.
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${
                            r.status === 'correct'
                              ? 'bg-[#edf5f0] text-[#2d6a4f]'
                              : r.status === 'wrong'
                              ? 'bg-red-50 text-red-800'
                              : r.status === 'multiple'
                              ? 'bg-[#fdf4ee] text-[#9e3e1f]'
                              : 'bg-[#f2efe9] text-[#57534e]'
                          }`}
                        >
                          {r.status}
                        </span>
                        {r.correctOption && (
                          <span className="text-[11px] text-[#a8a29e]">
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
                                    ? 'bg-[#2d6a4f] border-[#2d6a4f] text-white'
                                    : r.status === 'wrong'
                                    ? 'bg-red-600 border-red-600 text-white'
                                    : 'bg-[#1b365d] border-[#1b365d] text-white'
                                  : 'border-[#d6d0c4] text-[#57534e] hover:border-[#1c1917]'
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
          <div className="bg-[#fffefc] rounded-lg max-w-xl w-full overflow-hidden border border-[#e0dbd1]">
            <div className="px-4 py-3 border-b border-[#ece7dd] flex items-center justify-between">
              <span className="text-sm font-semibold text-[#1c1917]">
                Capture OMR Sheet from Camera / Scanner
              </span>
              <button onClick={closeCameraScanner} className="text-[#57534e] hover:text-[#1c1917]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-black relative">
              <video ref={videoRef} playsInline muted className="w-full max-h-[60vh] object-contain" />
              <div className="pointer-events-none absolute inset-6 border-2 border-dashed border-white/60 rounded" />
            </div>
            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-xs text-[#78716c]">
                Keep all 4 black corner squares visible inside the frame.
              </span>
              <button
                onClick={captureCameraFrame}
                className="px-4 py-2 rounded-md bg-[#b44c2a] hover:bg-[#963c1f] text-white text-xs font-medium"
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
