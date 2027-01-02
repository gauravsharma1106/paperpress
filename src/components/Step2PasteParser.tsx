'use client';

import React, { useState, useMemo, useRef } from 'react';
import { ExamSection, QuestionItem } from '@/types/exam';
import {
  parsePastedExamText,
  detectDuplicatesInRawText,
  removeDuplicateQuestionsFromRawText,
} from '@/lib/parser';
import { extractTextFromDocument } from '@/lib/file-import';
import { QuestionBankModal } from './QuestionBankModal';
import { SymbolBankModal } from './SymbolBankModal';
import {
  SAMPLE_SCIENCE_RAW_TEXT,
  SAMPLE_MATH_RAW_TEXT,
  SAMPLE_HINDI_BILINGUAL_RAW_TEXT,
} from '@/lib/sample-data';
import { ArrowLeft, ArrowRight, ChevronDown, ChevronUp, Upload, AlertTriangle, Trash2, BookOpen, Check, Sparkles } from 'lucide-react';

function formatQuestionsForRawEditor(questions: QuestionItem[], startNum: number): string {
  return questions
    .map((q, idx) => {
      const num = startNum + idx;
      const marksTag = q.marks !== undefined ? ` [${q.marks} ${q.marks === 1 ? 'Mark' : 'Marks'}]` : '';
      const lines: string[] = [`Q${num}. ${q.text.trim()}${marksTag}`];
      if (q.options && q.options.length > 0) {
        for (const opt of q.options) {
          lines.push(`(${opt.key.toLowerCase()}) ${opt.text.trim()}`);
        }
      }
      if (q.hasChoiceOr && q.orQuestionText?.trim()) {
        lines.push('OR');
        lines.push(q.orQuestionText.trim());
      }
      if (q.answerHint?.trim()) {
        lines.push(`Ans: ${q.answerHint.trim()}`);
      }
      return lines.join('\n');
    })
    .join('\n\n');
}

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
  const [rawText, setRawText] = useState<string>(initialRawText);
  const [showGuide, setShowGuide] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [bankOpen, setBankOpen] = useState<boolean>(false);
  const [symbolOpen, setSymbolOpen] = useState<boolean>(false);
  const [bankNotice, setBankNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const cursorPosRef = useRef<{ start: number; end: number }>({ start: 0, end: 0 });

  const parsedPreview = useMemo(() => parsePastedExamText(rawText), [rawText]);

  const { duplicates, duplicateLineSet } = useMemo(
    () => detectDuplicatesInRawText(rawText),
    [rawText]
  );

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

  const handleRemoveDuplicates = () => {
    setRawText(removeDuplicateQuestionsFromRawText(rawText));
  };

  const syncBackdropScroll = () => {
    if (textareaRef.current && backdropRef.current) {
      backdropRef.current.scrollTop = textareaRef.current.scrollTop;
      backdropRef.current.scrollLeft = textareaRef.current.scrollLeft;
    }
  };

  const handleFileImport = async (file: File) => {
    setImportError(null);
    setIsImporting(true);
    try {
      const extracted = await extractTextFromDocument(file);
      if (!extracted.trim()) {
        setImportError(
          'No selectable text was found in this file. If it is a scanned PDF photo, copy the text manually.'
        );
        return;
      }
      setRawText(extracted);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to import file.');
    } finally {
      setIsImporting(false);
    }
  };

  const handleInsertFromBank = (questionsToAdd: QuestionItem[]) => {
    if (questionsToAdd.length === 0) return;
    const block = formatQuestionsForRawEditor(questionsToAdd, totalQuestions + 1);
    setRawText((prev) => {
      const trimmed = prev.trimEnd();
      return trimmed ? `${trimmed}\n\n${block}` : block;
    });
    const msg = `Loaded ${questionsToAdd.length} question${questionsToAdd.length > 1 ? 's' : ''} from Question Bank`;
    setBankNotice(msg);
    setTimeout(() => setBankNotice((cur) => (cur === msg ? null : cur)), 3000);
  };

  const handleInsertSymbol = (char: string) => {
    const el = textareaRef.current;
    const start = el ? el.selectionStart : cursorPosRef.current.start;
    const end = el ? el.selectionEnd : cursorPosRef.current.end;
    const safeStart = Math.max(0, Math.min(start ?? rawText.length, rawText.length));
    const safeEnd = Math.max(safeStart, Math.min(end ?? safeStart, rawText.length));

    setRawText((prev) => prev.slice(0, safeStart) + char + prev.slice(safeEnd));
    const nextPos = safeStart + char.length;
    cursorPosRef.current = { start: nextPos, end: nextPos };

    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextPos, nextPos);
      }
    });
  };

  const rawLines = useMemo(() => rawText.split(/\r?\n/), [rawText]);

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-20 md:pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#e0dbd1]">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1c1917]">
            Paste or Import Questions
          </h1>
          <p className="text-sm text-[#57534e] mt-0.5">
            Paste plain text or upload a <strong>.docx</strong>, <strong>.pdf</strong>, or <strong>.txt</strong> file. Duplicates are highlighted automatically.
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
          isDragOver ? 'border-[#1b365d] bg-[#eef2f6]' : 'border-[#c7c0b2] bg-[#fffefc]'
        }`}
      >
        <div className="text-xs text-[#57534e]">
          <strong className="text-[#1c1917]">Import from existing paper:</strong> Drop a Word (
          <code>.docx</code>), PDF (<code>.pdf</code>), or text (<code>.txt</code>) file here.
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (textareaRef.current) {
                cursorPosRef.current = {
                  start: textareaRef.current.selectionStart,
                  end: textareaRef.current.selectionEnd,
                };
              }
              setSymbolOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#e6c4b5] bg-[#f8ede8] hover:bg-[#f2dfd6] text-xs font-semibold text-[#b44c2a]"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Symbols (Ω ∑ √)</span>
          </button>
          <button
            type="button"
            onClick={() => setBankOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#1b365d] bg-[#eef2f6] hover:bg-[#dfe7f0] text-xs font-semibold text-[#1b365d]"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Load from Question Bank</span>
          </button>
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

      {bankNotice && (
        <div className="px-3.5 py-2 rounded-md bg-[#edf5f0] border border-[#b7dcc6] text-xs text-[#2d6a4f] flex items-center gap-2">
          <Check className="w-4 h-4 flex-shrink-0" />
          <span>{bankNotice}</span>
        </div>
      )}

      {importError && (
        <div className="px-3.5 py-2.5 rounded-md bg-[#fdf4ee] border border-[#ecc9b5] text-xs text-[#9e3e1f] flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{importError}</span>
        </div>
      )}

      {/* Duplicate Question Warning Banner */}
      {duplicates.length > 0 && (
        <div className="px-4 py-3 rounded-lg bg-[#fef2f2] border border-[#f5c2c2] text-xs text-[#8a1c1c] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="w-4 h-4 text-[#b42318]" />
              <span>
                {duplicates.length} duplicate question{duplicates.length > 1 ? 's' : ''} detected (highlighted below)
              </span>
            </div>
            <button
              onClick={handleRemoveDuplicates}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#b42318] hover:bg-[#911c12] text-white text-[11px] font-medium"
            >
              <Trash2 className="w-3 h-3" />
              Remove duplicate{duplicates.length > 1 ? 's' : ''}
            </button>
          </div>
          <ul className="list-disc list-inside space-y-0.5 text-[11px] text-[#7a1d1d]">
            {duplicates.map((d, idx) => (
              <li key={`${d.startLine}-${idx}`}>
                <strong>{d.label}</strong> duplicates <strong>{d.originalLabel}</strong>: &ldquo;{d.snippet}
                {d.snippet.length >= 72 ? '…' : ''}&rdquo;
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Stats + Presets row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-[#fffefc] border border-[#e0dbd1] rounded-lg px-4 py-3">
        <div className="grid grid-cols-5 gap-2 sm:gap-5 text-xs tabular-nums">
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
          <div>
            <span className="text-[#78716c] block">Dupes</span>
            <span
              className={`font-semibold text-sm ${
                duplicates.length > 0 ? 'text-[#b42318]' : 'text-[#2d6a4f]'
              }`}
            >
              {duplicates.length}
            </span>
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

      {/* Textarea with live duplicate-line highlight overlay */}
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

        <div className="relative rounded-md border border-[#d6d0c4] bg-[#faf8f4] focus-within:ring-1 focus-within:ring-[#1b365d] focus-within:border-[#1b365d] focus-within:bg-white overflow-hidden">
          {/* Synchronized highlight backdrop showing duplicate question blocks */}
          <div
            ref={backdropRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 font-mono text-[12.5px] sm:text-[13px] p-3.5 leading-relaxed whitespace-pre-wrap break-words overflow-hidden text-transparent"
          >
            {rawLines.map((line, idx) => {
              const isDup = duplicateLineSet.has(idx);
              return (
                <div
                  key={idx}
                  className={
                    isDup
                      ? 'bg-[#fee2e2] rounded-[2px] -mx-1 px-1 shadow-[inset_3px_0_0_#b42318]'
                      : ''
                  }
                >
                  {line || ' '}
                </div>
              );
            })}
          </div>

          <textarea
            ref={textareaRef}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            onScroll={syncBackdropScroll}
            placeholder="Paste questions here..."
            rows={16}
            spellCheck={false}
            className="relative z-10 w-full font-mono text-[12.5px] sm:text-[13px] p-3.5 bg-transparent text-[#1c1917] leading-relaxed focus:outline-none resize-y caret-[#1c1917]"
          />
        </div>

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
      <div className="md:hidden fixed bottom-0 left-0 right-0 px-3 pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom))] bg-[#fffefc]/95 backdrop-blur-md border-t border-[#e0dbd1] z-40 flex items-center justify-between gap-2">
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

      {/* Load saved questions directly into Step 2 raw text */}
      <QuestionBankModal
        open={bankOpen}
        onClose={() => setBankOpen(false)}
        onInsertQuestion={(q) => handleInsertFromBank([q])}
        onBuildPaperFromSelection={(qs) => handleInsertFromBank(qs)}
        insertSelectedLabel="Load Selected into Questions"
      />

      {/* Symbol Bank with Search, Visual Description Match & Draw-to-Find */}
      <SymbolBankModal
        open={symbolOpen}
        onClose={() => setSymbolOpen(false)}
        onInsertSymbol={handleInsertSymbol}
      />
    </div>
  );
};
