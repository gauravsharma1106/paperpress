'use client';

import React from 'react';
import { PaperMode } from '@/types/exam';
import { ArrowRight, RotateCcw, FileCheck2, Cloud, CheckCircle2 } from 'lucide-react';
import { useAuth } from './AuthProvider';

interface Step0ModePickerProps {
  hasSavedDraft: boolean;
  isCloudDraft?: boolean;
  savedTitle?: string;
  savedMode?: PaperMode;
  onSelectMode: (mode: PaperMode) => void;
  onResumeDraft: () => void;
  onLoadPreset: (presetType: 'science' | 'math' | 'hindi') => void;
  onOpenCloudPapers?: () => void;
}

/** Miniature architectural SVG of a classic typeset exam paper */
const StandardSheetGlyph = () => (
  <svg viewBox="0 0 120 156" className="w-[82px] sm:w-[92px] h-auto drop-shadow-sm" aria-hidden="true">
    <rect x="2" y="2" width="116" height="152" rx="3" fill="#fffefc" stroke="#d5cec0" strokeWidth="1.5" />
    <rect x="24" y="14" width="72" height="5" rx="1" fill="#1b365d" />
    <rect x="34" y="23" width="52" height="3" rx="1" fill="#a8a29e" />
    <line x1="14" y1="33" x2="106" y2="33" stroke="#1c1917" strokeWidth="1.2" />
    <rect x="14" y="38" width="34" height="2.5" rx="1" fill="#78716c" />
    <rect x="74" y="38" width="32" height="2.5" rx="1" fill="#78716c" />
    <line x1="14" y1="48" x2="106" y2="48" stroke="#d6d3d1" strokeWidth="0.9" strokeDasharray="2 2" />
    <rect x="38" y="56" width="44" height="3" rx="1" fill="#1c1917" />
    <rect x="14" y="65" width="74" height="2.5" rx="1" fill="#44403c" />
    <rect x="96" y="65" width="10" height="2.5" rx="1" fill="#1b365d" />
    <rect x="20" y="72" width="60" height="2" rx="1" fill="#a8a29e" />
    <rect x="14" y="84" width="78" height="2.5" rx="1" fill="#44403c" />
    <rect x="96" y="84" width="10" height="2.5" rx="1" fill="#1b365d" />
    <rect x="20" y="91" width="68" height="2" rx="1" fill="#a8a29e" />
    <line x1="14" y1="104" x2="106" y2="104" stroke="#1c1917" strokeWidth="0.8" />
    <rect x="40" y="111" width="40" height="3" rx="1" fill="#1c1917" />
    <rect x="14" y="121" width="72" height="2.5" rx="1" fill="#44403c" />
    <rect x="96" y="121" width="10" height="2.5" rx="1" fill="#1b365d" />
    <rect x="20" y="128" width="64" height="2" rx="1" fill="#a8a29e" />
    <rect x="20" y="135" width="52" height="2" rx="1" fill="#a8a29e" />
    <rect x="46" y="144" width="28" height="2" rx="1" fill="#d6d3d1" />
  </svg>
);

/** Miniature SVG of a write-on question paper with ruled answer lines beneath each question */
const WorksheetSheetGlyph = () => (
  <svg viewBox="0 0 120 156" className="w-[82px] sm:w-[92px] h-auto drop-shadow-sm" aria-hidden="true">
    <rect x="2" y="2" width="116" height="152" rx="3" fill="#fffefc" stroke="#d5cec0" strokeWidth="1.5" />
    <rect x="24" y="14" width="72" height="5" rx="1" fill="#2d6a4f" />
    <rect x="34" y="23" width="52" height="3" rx="1" fill="#a8a29e" />
    <line x1="14" y1="33" x2="106" y2="33" stroke="#1c1917" strokeWidth="1.2" />
    {/* Q1 + answer lines */}
    <rect x="14" y="42" width="76" height="2.8" rx="1" fill="#1c1917" />
    <rect x="96" y="42" width="10" height="2.8" rx="1" fill="#2d6a4f" />
    <line x1="18" y1="53" x2="106" y2="53" stroke="#9ec5b0" strokeWidth="0.9" />
    <line x1="18" y1="62" x2="106" y2="62" stroke="#9ec5b0" strokeWidth="0.9" />
    <line x1="18" y1="71" x2="106" y2="71" stroke="#9ec5b0" strokeWidth="0.9" />
    {/* Q2 + answer lines */}
    <rect x="14" y="83" width="72" height="2.8" rx="1" fill="#1c1917" />
    <rect x="96" y="83" width="10" height="2.8" rx="1" fill="#2d6a4f" />
    <line x1="18" y1="94" x2="106" y2="94" stroke="#9ec5b0" strokeWidth="0.9" />
    <line x1="18" y1="103" x2="106" y2="103" stroke="#9ec5b0" strokeWidth="0.9" />
    <line x1="18" y1="112" x2="106" y2="112" stroke="#9ec5b0" strokeWidth="0.9" />
    {/* Q3 + answer lines */}
    <rect x="14" y="123" width="68" height="2.8" rx="1" fill="#1c1917" />
    <rect x="96" y="123" width="10" height="2.8" rx="1" fill="#2d6a4f" />
    <line x1="18" y1="134" x2="106" y2="134" stroke="#9ec5b0" strokeWidth="0.9" />
    <line x1="18" y1="143" x2="106" y2="143" stroke="#9ec5b0" strokeWidth="0.9" />
  </svg>
);

/** Miniature architectural SVG of a fiducial OMR bubble sheet */
const OmrSheetGlyph = () => (
  <svg viewBox="0 0 120 156" className="w-[82px] sm:w-[92px] h-auto drop-shadow-sm" aria-hidden="true">
    <rect x="2" y="2" width="116" height="152" rx="3" fill="#fffefc" stroke="#d5cec0" strokeWidth="1.5" />
    <rect x="9" y="9" width="7" height="7" fill="#1c1917" />
    <rect x="104" y="9" width="7" height="7" fill="#1c1917" />
    <rect x="9" y="140" width="7" height="7" fill="#1c1917" />
    <rect x="104" y="140" width="7" height="7" fill="#1c1917" />
    <rect x="28" y="20" width="64" height="4.5" rx="1" fill="#b44c2a" />
    <rect x="38" y="28" width="44" height="2.5" rx="1" fill="#a8a29e" />
    <rect x="14" y="36" width="92" height="14" fill="none" stroke="#a8a29e" strokeWidth="0.9" />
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
  isCloudDraft = false,
  savedTitle,
  savedMode,
  onSelectMode,
  onResumeDraft,
  onLoadPreset,
  onOpenCloudPapers,
}) => {
  const { user, openAuthModal, syncStatus } = useAuth();
  const modeLabel =
    savedMode === 'omr' ? 'OMR' : savedMode === 'worksheet' ? 'Write-On' : 'Standard';

  return (
    <div className="max-w-6xl mx-auto py-1 sm:py-3 space-y-4 sm:space-y-5">
      {/* Editorial Intro — compact so cards + Start buttons stay above the fold */}
      <div className="text-center max-w-2xl mx-auto space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-[#e8e2d7] text-[#44403c] text-[10.5px] font-semibold uppercase tracking-[0.12em]">
          <span>New Assessment</span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl lg:text-[34px] font-bold text-[#1c1917] leading-[1.15]">
          What kind of test paper are you preparing?
        </h1>
        <p className="text-xs sm:text-sm text-[#57534e] leading-snug">
          Choose a format to tailor your layout, spacing, print setup, and grading tools.
        </p>
      </div>

      {/* 3 Mode Selection Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
        {/* 1. Standard Exam Paper */}
        <button
          onClick={() => onSelectMode('standard')}
          className="group text-left bg-[#fffefc] rounded-xl border border-[#dcd6ca] hover:border-[#1b365d] p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-12px_rgba(27,54,93,0.22)] flex flex-col justify-between gap-3.5"
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2">
                <span className="inline-block text-[10px] font-bold uppercase tracking-[0.14em] text-[#1b365d] bg-[#eef2f6] px-2.5 py-0.5 rounded">
                  Written Format
                </span>
                <h2 className="font-display text-xl font-bold text-[#1c1917] leading-tight">
                  Normal Exam Paper
                </h2>
              </div>
              <div className="flex-shrink-0 transition-transform duration-200 group-hover:rotate-[-1.5deg] group-hover:scale-[1.03]">
                <StandardSheetGlyph />
              </div>
            </div>
            <p className="text-xs text-[#57534e] leading-relaxed">
              Classic school exams and board-style question papers mixing subjective questions, internal choices (OR), tables, formulas, and MCQs.
            </p>
          </div>

          <div className="pt-3.5 border-t border-[#ece7dd] flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[#57534e]">PDF · DOCX · Set A–D</span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1b365d] group-hover:translate-x-0.5 transition-transform whitespace-nowrap">
              Start <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </button>

        {/* 2. Write-On Answer Space Paper */}
        <button
          onClick={() => onSelectMode('worksheet')}
          className="group text-left bg-[#fffefc] rounded-xl border border-[#dcd6ca] hover:border-[#2d6a4f] p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-12px_rgba(45,106,79,0.22)] flex flex-col justify-between gap-3.5"
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2">
                <span className="inline-block text-[10px] font-bold uppercase tracking-[0.14em] text-[#2d6a4f] bg-[#edf5f0] px-2.5 py-0.5 rounded">
                  Write-On Sheet
                </span>
                <h2 className="font-display text-xl font-bold text-[#1c1917] leading-tight">
                  Paper with Answer Space
                </h2>
              </div>
              <div className="flex-shrink-0 transition-transform duration-200 group-hover:rotate-[1deg] group-hover:scale-[1.03]">
                <WorksheetSheetGlyph />
              </div>
            </div>
            <p className="text-xs text-[#57534e] leading-relaxed">
              Students write answers directly beneath each question. Choose ruled lines, blank box, or dot-grid with fully adjustable line counts.
            </p>
          </div>

          <div className="pt-3.5 border-t border-[#ece7dd] flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[#57534e]">Lines · Box · Per-Q size</span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2d6a4f] group-hover:translate-x-0.5 transition-transform whitespace-nowrap">
              Start <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </button>

        {/* 3. OMR-Based Test */}
        <button
          onClick={() => onSelectMode('omr')}
          className="group text-left bg-[#fffefc] rounded-xl border border-[#dcd6ca] hover:border-[#b44c2a] p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-12px_rgba(180,76,42,0.22)] flex flex-col justify-between gap-3.5"
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2">
                <span className="inline-block text-[10px] font-bold uppercase tracking-[0.14em] text-[#b44c2a] bg-[#f8ede8] px-2.5 py-0.5 rounded">
                  Auto-Graded
                </span>
                <h2 className="font-display text-xl font-bold text-[#1c1917] leading-tight">
                  OMR-Based Test
                </h2>
              </div>
              <div className="flex-shrink-0 transition-transform duration-200 group-hover:rotate-[1.5deg] group-hover:scale-[1.03]">
                <OmrSheetGlyph />
              </div>
            </div>
            <p className="text-xs text-[#57534e] leading-relaxed">
              Objective MCQ exams with a printable A4 bubble answer sheet, Roll No &amp; Set Code grids, PDF batch scanning, and instant analytics.
            </p>
          </div>

          <div className="pt-3.5 border-t border-[#ece7dd] flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[#57534e]">10–100 Q · Report Cards</span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#b44c2a] group-hover:translate-x-0.5 transition-transform whitespace-nowrap">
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
                Resume {isCloudDraft ? 'cloud ' : ''}draft:{' '}
                <strong>{savedTitle || 'Untitled Exam'}</strong>
              </span>
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-[#f2efe9] text-[#57534e] flex-shrink-0">
              {modeLabel}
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

      {/* Frictionless Optional Cloud Sync Strip */}
      <div className="rounded-xl border border-[#dcd6ca] bg-[#fffefc]/85 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2.5">
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
              user ? 'bg-[#edf5f0] text-[#2d6a4f]' : 'bg-[#eef2f6] text-[#1b365d]'
            }`}
          >
            {user ? <CheckCircle2 className="w-4 h-4" /> : <Cloud className="w-4 h-4" />}
          </div>
          <div className="text-xs leading-snug">
            {user ? (
              <>
                <span className="font-semibold text-[#1c1917] block">
                  Cloud Sync active · {user.email}
                </span>
                <span className="text-[#57534e]">
                  {syncStatus === 'synced'
                    ? 'Papers, templates, and question bank sync in real time between your phone and PC.'
                    : syncStatus === 'syncing'
                    ? 'Syncing your library now...'
                    : 'Working offline — changes will sync when back online.'}
                </span>
              </>
            ) : (
              <>
                <span className="font-semibold text-[#1c1917] block">
                  No sign-up needed to create or print papers
                </span>
                <span className="text-[#57534e]">
                  Create as a guest right away. Sign in only if you want to save papers &amp; sync between phone and PC.
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {user ? (
            onOpenCloudPapers && (
              <button
                onClick={onOpenCloudPapers}
                className="w-full sm:w-auto px-3.5 py-2 rounded-lg bg-[#1b365d] hover:bg-[#142847] text-white text-xs font-semibold whitespace-nowrap"
              >
                Open Cloud Papers
              </button>
            )
          ) : (
            <>
              <button
                onClick={() =>
                  openAuthModal('Create a free account only when you want cross-device cloud sync.')
                }
                className="flex-1 sm:flex-initial px-3.5 py-2 rounded-lg border border-[#1b365d] text-[#1b365d] hover:bg-[#eef2f6] text-xs font-semibold whitespace-nowrap"
              >
                Sign In / Sign Up
              </button>
              {onOpenCloudPapers && (
                <button
                  onClick={onOpenCloudPapers}
                  className="px-3 py-2 rounded-lg border border-[#d6d0c4] text-[#44403c] hover:bg-[#f2efe9] text-xs font-medium whitespace-nowrap"
                >
                  Cloud Papers
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
