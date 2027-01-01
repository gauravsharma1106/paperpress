'use client';

import React, { useState, useMemo, useRef } from 'react';
import { ExamSection } from '@/types/exam';
import { parsePastedExamText } from '@/lib/parser';
import { extractTextFromDocument } from '@/lib/file-import';
import {
  SAMPLE_SCIENCE_RAW_TEXT,
  SAMPLE_MATH_RAW_TEXT,
  SAMPLE_HINDI_BILINGUAL_RAW_TEXT,
} from '@/lib/sample-data';
import { ArrowLeft, ArrowRight, ChevronDown, ChevronUp, Upload, AlertTriangle } from 'lucide-react';

interface Step2PasteParserProps {
  onParsed: (sections: ExamSection[], rawText: string) => void;
  initialRawText?: string;
  onBack: () => void;
}

export const Step2PasteParser: React.FC<Step2PasteParserProps> = ({
  onParsed,
  initialRawText = '',
  onBack,
}) => {
  const [rawText, setRawText] = useState<string>(initialRawText || SAMPLE_SCIENCE_RAW_TEXT);
  const [showGuide, setShowGuide] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const parsedPreview = useMemo(() => parsePastedExamText(rawText), [rawText]);

  const totalQuestions = useMemo(
    () => parsedPreview.reduce((sum, s) => sum + s.questions.length, 0),
    [parsedPreview]
  );

  const totalMarks = useMemo(
    () =>
      parsedPreview.reduce(
        (sum, s) => sum + s.questions.reduce((qSum, q) => qSum + (q.marks || 0), 0),
        0
      ),
    [parsedPreview]
  );

  const totalMcqs = useMemo(
    () =>
      parsedPreview.reduce(
        (sum, s) => sum + s.questions.filter((q) => q.type === 'mcq').length,
        0
      ),
    [parsedPreview]
  );

  const handleParseAndProceed = () => {
    const sections = parsePastedExamText(rawText);
    onParsed(sections, rawText);
  };

  const handleFileImport = async (file: File) => {
    setImportError(null);
    setIsImporting(true);
    try {
      const extracted = await extractTextFromDocument(file);
      if (!extracted.trim()) {
        setImportError('No selectable text was found in this file. If it is a scanned PDF photo, copy the text manually.');
        return;
      }
      setRawText(extracted);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to import file.');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-20 md:pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#e0dbd1]">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1c1917]">
            Paste or Import Questions
          </h1>
          <p className="text-sm text-[#57534e] mt-0.5">
            Paste plain text or upload a <strong>.docx</strong>, <strong>.pdf</strong>, or <strong>.txt</strong> file. Sections, marks, MCQs, and answer keys are detected automatically.
          </p>
        </div>
        <div className="hidden sm:flex items-center gap-2">
          <button
            onClick={onBack}
            className="px-3.5 py-2 rounded-md border border-[#d6d0c4] bg-[#fffefc] hover:bg-[#e9e4da] text-[#44403c] text-sm font-medium"
          >
            Back
          </button>
          <button
            onClick={handleParseAndProceed}
            disabled={totalQuestions === 0}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#1b365d] hover:bg-[#142847] text-white text-sm font-medium disabled:opacity-40"
          >
            <span>Parse {totalQuestions} Questions</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* File Import Drop Bar */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOver(false);
          const f = e.dataTransfer.files?.[0];
          if (f) handleFileImport(f);
        }}
        className={`rounded-lg border border-dashed px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
          isDragOver
            ? 'border-[#1b365d] bg-[#eef2f6]'
            : 'border-[#c7c0b2] bg-[#fffefc]'
        }`}
      >
        <div className="text-xs text-[#57534e]">
          <strong className="text-[#1c1917]">Import from existing paper:</strong> Drop a Word (
          <code>.docx</code>), PDF (<code>.pdf</code>), or text (<code>.txt</code>) file here.
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".docx,.pdf,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFileImport(f);
              e.target.value = '';
            }}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isImporting}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#d6d0c4] bg-[#faf8f4] hover:bg-[#e9e4da] text-xs font-medium text-[#1c1917] disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{isImporting ? 'Extracting text...' : 'Import .docx / .pdf / .txt'}</span>
          </button>
        </div>
      </div>

      {importError && (
        <div className="px-3.5 py-2.5 rounded-md bg-[#fdf4ee] border border-[#ecc9b5] text-xs text-[#9e3e1f] flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{importError}</span>
        </div>
      )}

      {/* Stats + Presets row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-[#fffefc] border border-[#e0dbd1] rounded-lg px-4 py-3">
        <div className="grid grid-cols-4 gap-3 sm:gap-6 text-xs tabular-nums">
          <div>
            <span className="text-[#78716c] block">Sections</span>
            <span className="font-semibold text-[#1c1917] text-sm">{parsedPreview.length}</span>
          </div>
          <div>
            <span className="text-[#78716c] block">Questions</span>
            <span className="font-semibold text-[#1c1917] text-sm">{totalQuestions}</span>
          </div>
          <div>
            <span className="text-[#78716c] block">MCQs</span>
            <span className="font-semibold text-[#1c1917] text-sm">{totalMcqs}</span>
          </div>
          <div>
            <span className="text-[#78716c] block">Marks</span>
            <span className="font-semibold text-[#1c1917] text-sm">{totalMarks}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pt-2 md:pt-0 border-t md:border-t-0 border-[#ece7dd]">
          <span className="text-[11px] text-[#a8a29e] mr-1 whitespace-nowrap">Insert sample:</span>
          <button
            onClick={() => setRawText(SAMPLE_SCIENCE_RAW_TEXT)}
            className="px-2.5 py-1 rounded border border-[#d6d0c4] hover:bg-[#e9e4da] text-xs font-medium text-[#44403c] whitespace-nowrap"
          >
            Science
          </button>
          <button
            onClick={() => setRawText(SAMPLE_MATH_RAW_TEXT)}
            className="px-2.5 py-1 rounded border border-[#d6d0c4] hover:bg-[#e9e4da] text-xs font-medium text-[#44403c] whitespace-nowrap"
          >
            Math
          </button>
          <button
            onClick={() => setRawText(SAMPLE_HINDI_BILINGUAL_RAW_TEXT)}
            className="px-2.5 py-1 rounded border border-[#d6d0c4] hover:bg-[#e9e4da] text-xs font-medium text-[#44403c] whitespace-nowrap"
          >
            हिंदी
          </button>
          <button
            onClick={() => setRawText('')}
            className="px-2.5 py-1 rounded border border-[#e0dbd1] hover:bg-red-50 hover:text-red-700 text-xs text-[#78716c] whitespace-nowrap"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Textarea */}
      <section className="bg-[#fffefc] rounded-lg border border-[#e0dbd1] p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#78716c]">
            Raw Question Text
          </span>
          <button
            onClick={() => setShowGuide((g) => !g)}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#1b365d] hover:underline"
          >
            <span>Format syntax</span>
            {showGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {showGuide && (
          <div className="p-3 rounded-md bg-[#f8f5ef] border border-[#e0dbd1] text-xs text-[#44403c] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            <div><strong className="text-[#1c1917]">Sections:</strong> <code>SECTION A</code>, <code>PART I</code></div>
            <div><strong className="text-[#1c1917]">Questions:</strong> <code>1.</code> or <code>Q1.</code></div>
            <div><strong className="text-[#1c1917]">Marks:</strong> <code>[2 Marks]</code> or <code>[4]</code></div>
            <div><strong className="text-[#1c1917]">MCQ Options:</strong> <code>(a) ...</code> on new or same line</div>
            <div><strong className="text-[#1c1917]">Answer Key:</strong> <code>Ans: (c) Hydrogen</code></div>
            <div><strong className="text-[#1c1917]">Choice / Math:</strong> <code>OR</code>, <code>\frac&#123;a&#125;&#123;b&#125;</code></div>
          </div>
        )}

        <textarea
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder="Paste questions here..."
          rows={16}
          className="w-full font-mono text-[12.5px] sm:text-[13px] p-3.5 rounded-md border border-[#d6d0c4] bg-[#faf8f4] focus:bg-white text-[#1c1917] leading-relaxed focus:outline-none focus:ring-1 focus:ring-[#1b365d] focus:border-[#1b365d] resize-y"
        />

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-2 border-t border-[#ece7dd]">
          <button
            onClick={onBack}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md border border-[#d6d0c4] text-[#44403c] hover:bg-[#e9e4da] text-xs font-medium"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Template
          </button>
          <button
            onClick={handleParseAndProceed}
            disabled={totalQuestions === 0}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-[#1b365d] hover:bg-[#142847] text-white text-sm font-medium disabled:opacity-40"
          >
            <span>Open in Editor ({totalQuestions} Questions)</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Mobile bottom bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 px-3 py-2.5 bg-[#fffefc] border-t border-[#e0dbd1] z-40 flex items-center justify-between gap-2">
        <button
          onClick={onBack}
          className="px-3 py-2 rounded-md border border-[#d6d0c4] text-[#44403c] text-xs font-medium"
        >
          Back
        </button>
        <button
          onClick={handleParseAndProceed}
          disabled={totalQuestions === 0}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-md bg-[#1b365d] text-white text-xs font-medium disabled:opacity-40"
        >
          <span>Parse {totalQuestions} Questions</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
