'use client';

import React from 'react';
import { PaperMode } from '@/types/exam';
import { ArrowRight, RotateCcw, FileCheck2 } from 'lucide-react';

interface Step0ModePickerProps {
  hasSavedDraft: boolean;
  savedTitle?: string;
  savedMode?: PaperMode;
  onSelectMode: (mode: PaperMode) => void;
  onResumeDraft: () => void;
  onLoadPreset: (presetType: 'science' | 'math' | 'hindi') => void;
}

/** Miniature architectural SVG of a classic typeset exam paper */
const StandardSheetGlyph = () => (
  <svg viewBox="0 0 120 156" className="w-[96px] sm:w-[108px] h-auto drop-shadow-sm" aria-hidden="true">
    <rect x="2" y="2" width="116" height="152" rx="3" fill="#fffefc" stroke="#d5cec0" strokeWidth="1.5" />
    {/* Header */}
    <rect x="24" y="14" width="72" height="5" rx="1" fill="#1b365d" />
    <rect x="34" y="23" width="52" height="3" rx="1" fill="#a8a29e" />
    <line x1="14" y1="33" x2="106" y2="33" stroke="#1c1917" strokeWidth="1.2" />
    {/* Meta lines */}
    <rect x="14" y="38" width="34" height="2.5" rx="1" fill="#78716c" />
    <rect x="74" y="38" width="32" height="2.5" rx="1" fill="#78716c" />
    <rect x="14" y="44" width="26" height="2.5" rx="1" fill="#a8a29e" />
    <rect x="82" y="44" width="24" height="2.5" rx="1" fill="#a8a29e" />
    <line x1="14" y1="53" x2="106" y2="53" stroke="#d6d3d1" strokeWidth="0.9" strokeDasharray="2 2" />
    {/* Section A */}
    <rect x="38" y="61" width="44" height="3" rx="1" fill="#1c1917" />
    <rect x="14" y="70" width="74" height="2.5" rx="1" fill="#44403c" />
    <rect x="96" y="70" width="10" height="2.5" rx="1" fill="#1b365d" />
    <rect x="20" y="76" width="60" height="2" rx="1" fill="#a8a29e" />
    <rect x="20" y="81" width="32" height="2" rx="1" fill="#a8a29e" />
    <rect x="58" y="81" width="30" height="2" rx="1" fill="#a8a29e" />
    {/* Section B */}
    <rect x="14" y="92" width="78" height="2.5" rx="1" fill="#44403c" />
    <rect x="96" y="92" width="10" height="2.5" rx="1" fill="#1b365d" />
    <rect x="20" y="98" width="68" height="2" rx="1" fill="#a8a29e" />
    {/* Section C */}
    <line x1="14" y1="108" x2="106" y2="108" stroke="#1c1917" strokeWidth="0.8" />
    <rect x="40" y="114" width="40" height="3" rx="1" fill="#1c1917" />
    <rect x="14" y="123" width="72" height="2.5" rx="1" fill="#44403c" />
    <rect x="96" y="123" width="10" height="2.5" rx="1" fill="#1b365d" />
    <rect x="20" y="129" width="64" height="2" rx="1" fill="#a8a29e" />
    <rect x="20" y="135" width="52" height="2" rx="1" fill="#a8a29e" />
    {/* Footer */}
    <rect x="46" y="144" width="28" height="2" rx="1" fill="#d6d3d1" />
  </svg>
);

/** Miniature architectural SVG of a fiducial OMR bubble sheet */
const OmrSheetGlyph = () => (
  <svg viewBox="0 0 120 156" className="w-[96px] sm:w-[108px] h-auto drop-shadow-sm" aria-hidden="true">
    <rect x="2" y="2" width="116" height="152" rx="3" fill="#fffefc" stroke="#d5cec0" strokeWidth="1.5" />
    {/* 4 black corner fiducial markers */}
    <rect x="9" y="9" width="7" height="7" fill="#1c1917" />
    <rect x="104" y="9" width="7" height="7" fill="#1c1917" />
    <rect x="9" y="140" width="7" height="7" fill="#1c1917" />
    <rect x="104" y="140" width="7" height="7" fill="#1c1917" />
    {/* Title */}
    <rect x="28" y="20" width="64" height="4.5" rx="1" fill="#b44c2a" />
    <rect x="38" y="28" width="44" height="2.5" rx="1" fill="#a8a29e" />
    {/* Student box */}
    <rect x="14" y="36" width="92" height="14" fill="none" stroke="#a8a29e" strokeWidth="0.9" />
    <line x1="68" y1="36" x2="68" y2="50" stroke="#d6d3d1" strokeWidth="0.8" />
    {/* 2 columns of bubble rows */}
    {[0, 1].map((col) => {
      const cx0 = col === 0 ? 14 : 64;
      return (
        <g key={col}>
          <rect x={cx0} y={58} width={42} height={74} fill="none" stroke="#78716c" strokeWidth="0.8" />
          <rect x={cx0 + 0.5} y={58.5} width={41} height={8} fill="#f0ece3" />
          {[0, 1, 2, 3, 4, 5].map((row) => {
            const ry = 74 + row * 9.5;
            const filledOpt = (row * 3 + col) % 4;
            return (
              <g key={row}>
                <rect x={cx0 + 3} y={ry - 1.2} width={5} height={2.4} rx="0.5" fill="#78716c" />
                {[0, 1, 2, 3].map((opt) => (
                  <circle
                    key={opt}
                    cx={cx0 + 14 + opt * 7.5}
                    cy={ry}
                    r={2.8}
                    fill={opt === filledOpt ? '#b44c2a' : '#fffefc'}
                    stroke={opt === filledOpt ? '#b44c2a' : '#57534e'}
                    strokeWidth="0.85"
                  />
                ))}
              </g>
            );
          })}
        </g>
      );
    })}
  </svg>
);

export const Step0ModePicker: React.FC<Step0ModePickerProps> = ({
  hasSavedDraft,
  savedTitle,
  savedMode,
  onSelectMode,
  onResumeDraft,
  onLoadPreset,
}) => {
  return (
    <div className="max-w-5xl mx-auto py-4 sm:py-10 space-y-8">
      {/* Editorial Intro */}
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e8e2d7] text-[#44403c] text-[11px] font-semibold uppercase tracking-[0.12em]">
          <span>New Assessment</span>
        </div>
        <h1 className="font-display text-3xl sm:text-4xl md:text-[42px] font-bold text-[#1c1917] leading-[1.12]">
          What kind of test paper are you preparing today?
        </h1>
        <p className="text-sm sm:text-[15px] text-[#57534e] leading-relaxed">
          Choose a format to tailor your workspace, print layout, and grading tools. You can switch modes anytime from the header.
        </p>
      </div>

      {/* Mode Selection Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Standard Exam Paper */}
        <button
          onClick={() => onSelectMode('standard')}
          className="group text-left bg-[#fffefc] rounded-xl border border-[#dcd6ca] hover:border-[#1b365d] p-6 sm:p-7 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-12px_rgba(27,54,93,0.22)] flex flex-col justify-between gap-6"
        >
          <div className="flex items-start justify-between gap-5">
            <div className="space-y-2.5 flex-1">
              <span className="inline-block text-[10px] font-bold uppercase tracking-[0.14em] text-[#1b365d] bg-[#eef2f6] px-2.5 py-1 rounded">
                Written Format
              </span>
              <h2 className="font-display text-2xl font-bold text-[#1c1917]">
                Normal Exam Paper
              </h2>
              <p className="text-xs sm:text-[13px] text-[#57534e] leading-relaxed">
                For school exams, class tests, and board-style papers mixing subjective questions, internal choices (OR), math formulas, diagrams, and MCQs.
              </p>
            </div>
            <div className="flex-shrink-0 transition-transform duration-200 group-hover:rotate-[-1.5deg] group-hover:scale-[1.03]">
              <StandardSheetGlyph />
            </div>
          </div>

          <div className="pt-4 border-t border-[#ece7dd] flex items-center justify-between gap-3">
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-medium text-[#57534e]">
              <span>· Multi-page A4</span>
              <span>· PDF &amp; Word (.docx)</span>
              <span>· LaTeX Math</span>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1b365d] group-hover:translate-x-0.5 transition-transform whitespace-nowrap">
              Start <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </button>

        {/* OMR-Based Test */}
        <button
          onClick={() => onSelectMode('omr')}
          className="group text-left bg-[#fffefc] rounded-xl border border-[#dcd6ca] hover:border-[#b44c2a] p-6 sm:p-7 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-12px_rgba(180,76,42,0.22)] flex flex-col justify-between gap-6"
        >
          <div className="flex items-start justify-between gap-5">
            <div className="space-y-2.5 flex-1">
              <span className="inline-block text-[10px] font-bold uppercase tracking-[0.14em] text-[#b44c2a] bg-[#f8ede8] px-2.5 py-1 rounded">
                Auto-Graded
              </span>
              <h2 className="font-display text-2xl font-bold text-[#1c1917]">
                OMR-Based Test
              </h2>
              <p className="text-xs sm:text-[13px] text-[#57534e] leading-relaxed">
                For objective MCQ exams with a printable A4 bubble answer sheet. Scan via camera, local scanner bridge, or upload photos to grade instantly.
              </p>
            </div>
            <div className="flex-shrink-0 transition-transform duration-200 group-hover:rotate-[1.5deg] group-hover:scale-[1.03]">
              <OmrSheetGlyph />
            </div>
          </div>

          <div className="pt-4 border-t border-[#ece7dd] flex items-center justify-between gap-3">
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-medium text-[#57534e]">
              <span>· 10–100 bubbles</span>
              <span>· Negative marking</span>
              <span>· CSV results</span>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#b44c2a] group-hover:translate-x-0.5 transition-transform whitespace-nowrap">
              Start <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </button>
      </div>

      {/* Resume Draft + Quick Sample Strip */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
        {hasSavedDraft ? (
          <button
            onClick={onResumeDraft}
            className="inline-flex items-center justify-between sm:justify-start gap-3 px-4 py-2.5 rounded-lg bg-[#fffefc] border border-[#dcd6ca] hover:border-[#1c1917] text-xs transition-colors"
          >
            <span className="inline-flex items-center gap-2 text-[#1c1917] font-medium truncate">
              <FileCheck2 className="w-4 h-4 text-[#2d6a4f] flex-shrink-0" />
              <span className="truncate">
                Resume draft: <strong>{savedTitle || 'Untitled Exam'}</strong>
              </span>
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-[#f2efe9] text-[#57534e] flex-shrink-0">
              {savedMode === 'omr' ? 'OMR' : 'Standard'}
            </span>
          </button>
        ) : (
          <div className="text-xs text-[#78716c] flex items-center gap-1.5">
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Works offline. Drafts save automatically in your browser.</span>
          </div>
        )}

        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] text-[#78716c] mr-1">Or open a sample:</span>
          <button
            onClick={() => onLoadPreset('science')}
            className="px-2.5 py-1.5 rounded-md border border-[#d6d0c4] bg-[#fffefc] hover:bg-[#e9e4da] text-[11px] font-medium text-[#1c1917]"
          >
            Science
          </button>
          <button
            onClick={() => onLoadPreset('math')}
            className="px-2.5 py-1.5 rounded-md border border-[#d6d0c4] bg-[#fffefc] hover:bg-[#e9e4da] text-[11px] font-medium text-[#1c1917]"
          >
            Math
          </button>
          <button
            onClick={() => onLoadPreset('hindi')}
            className="px-2.5 py-1.5 rounded-md border border-[#d6d0c4] bg-[#fffefc] hover:bg-[#e9e4da] text-[11px] font-medium text-[#1c1917]"
          >
            हिंदी
          </button>
        </div>
      </div>
    </div>
  );
};
