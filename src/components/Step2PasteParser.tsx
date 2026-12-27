'use client';

import React, { useState, useMemo } from 'react';
import { ExamSection } from '@/types/exam';
import { parsePastedExamText } from '@/lib/parser';
import {
  SAMPLE_SCIENCE_RAW_TEXT,
  SAMPLE_MATH_RAW_TEXT,
  SAMPLE_HINDI_BILINGUAL_RAW_TEXT,
} from '@/lib/sample-data';
import { ArrowLeft, ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';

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

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-20 md:pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#e2e2dc]">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1c1917]">
            Paste or Type Questions
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Paste plain text from Word, PDF, or notes. Sections, marks, MCQs, and answer hints are detected automatically.
          </p>
        </div>
        <div className="hidden sm:flex items-center gap-2">
          <button
            onClick={onBack}
            className="px-3.5 py-2 rounded-md border border-[#d4d4cc] bg-white hover:bg-[#f4f4f1] text-neutral-700 text-sm font-medium"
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

      {/* Stats + Presets row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white border border-[#e2e2dc] rounded-lg px-4 py-3">
        <div className="grid grid-cols-4 gap-3 sm:gap-6 text-xs tabular-nums">
          <div>
            <span className="text-neutral-500 block">Sections</span>
            <span className="font-semibold text-neutral-900 text-sm">{parsedPreview.length}</span>
          </div>
          <div>
            <span className="text-neutral-500 block">Questions</span>
            <span className="font-semibold text-neutral-900 text-sm">{totalQuestions}</span>
          </div>
          <div>
            <span className="text-neutral-500 block">MCQs</span>
            <span className="font-semibold text-neutral-900 text-sm">{totalMcqs}</span>
          </div>
          <div>
            <span className="text-neutral-500 block">Marks</span>
            <span className="font-semibold text-neutral-900 text-sm">{totalMarks}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pt-2 md:pt-0 border-t md:border-t-0 border-[#ecece6]">
          <span className="text-[11px] text-neutral-400 mr-1 whitespace-nowrap">Insert sample:</span>
          <button
            onClick={() => setRawText(SAMPLE_SCIENCE_RAW_TEXT)}
            className="px-2.5 py-1 rounded border border-[#d4d4cc] hover:bg-[#f4f4f1] text-xs font-medium text-neutral-700 whitespace-nowrap"
          >
            Science
          </button>
          <button
            onClick={() => setRawText(SAMPLE_MATH_RAW_TEXT)}
            className="px-2.5 py-1 rounded border border-[#d4d4cc] hover:bg-[#f4f4f1] text-xs font-medium text-neutral-700 whitespace-nowrap"
          >
            Math
          </button>
          <button
            onClick={() => setRawText(SAMPLE_HINDI_BILINGUAL_RAW_TEXT)}
            className="px-2.5 py-1 rounded border border-[#d4d4cc] hover:bg-[#f4f4f1] text-xs font-medium text-neutral-700 whitespace-nowrap"
          >
            हिंदी
          </button>
          <button
            onClick={() => setRawText('')}
            className="px-2.5 py-1 rounded border border-[#e2e2dc] hover:bg-red-50 hover:text-red-700 text-xs text-neutral-500 whitespace-nowrap"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Textarea */}
      <section className="bg-white rounded-lg border border-[#e2e2dc] p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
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
          <div className="p-3 rounded-md bg-[#f7f7f5] border border-[#e2e2dc] text-xs text-neutral-700 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            <div><strong className="text-neutral-900">Sections:</strong> <code>SECTION A</code>, <code>PART I</code></div>
            <div><strong className="text-neutral-900">Questions:</strong> <code>1.</code> or <code>Q1.</code></div>
            <div><strong className="text-neutral-900">Marks:</strong> <code>[2 Marks]</code> or <code>[4]</code></div>
            <div><strong className="text-neutral-900">MCQ Options:</strong> <code>(a) ...</code> on new or same line</div>
            <div><strong className="text-neutral-900">Answer Key:</strong> <code>Ans: (c) Hydrogen</code></div>
            <div><strong className="text-neutral-900">Choice / Math:</strong> <code>OR</code>, <code>\frac&#123;a&#125;&#123;b&#125;</code></div>
          </div>
        )}

        <textarea
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder="Paste questions here..."
          rows={17}
          className="w-full font-mono text-[12.5px] sm:text-[13px] p-3.5 rounded-md border border-[#d4d4cc] bg-[#fafaf8] focus:bg-white text-neutral-900 leading-relaxed focus:outline-none focus:ring-1 focus:ring-[#1b365d] focus:border-[#1b365d] resize-y"
        />

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-2 border-t border-[#ecece6]">
          <button
            onClick={onBack}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md border border-[#d4d4cc] text-neutral-700 hover:bg-[#f4f4f1] text-xs font-medium"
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
      <div className="md:hidden fixed bottom-0 left-0 right-0 px-3 py-2.5 bg-white border-t border-[#e2e2dc] z-40 flex items-center justify-between gap-2">
        <button
          onClick={onBack}
          className="px-3 py-2 rounded-md border border-[#d4d4cc] text-neutral-700 text-xs font-medium"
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
