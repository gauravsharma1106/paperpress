'use client';

import React from 'react';
import { ExamTemplate } from '@/types/exam';
import {
  Plus,
  Trash2,
  Upload,
  Image as ImageIcon,
  ArrowRight,
} from 'lucide-react';

interface Step1TemplateBuilderProps {
  template: ExamTemplate;
  onChange: (template: ExamTemplate) => void;
  onNext: () => void;
}

export const Step1TemplateBuilder: React.FC<Step1TemplateBuilderProps> = ({
  template,
  onChange,
  onNext,
}) => {
  const updateInstitution = (fields: Partial<ExamTemplate['institution']>) => {
    onChange({
      ...template,
      institution: { ...template.institution, ...fields },
    });
  };

  const updateMetadata = (fields: Partial<ExamTemplate['metadata']>) => {
    onChange({
      ...template,
      metadata: { ...template.metadata, ...fields },
    });
  };

  const updateStyling = (fields: Partial<ExamTemplate['styling']>) => {
    onChange({
      ...template,
      styling: { ...template.styling, ...fields },
    });
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          updateInstitution({ logoUrl: event.target.result as string });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const addInstruction = () => {
    onChange({
      ...template,
      instructions: [...template.instructions, 'All questions are compulsory.'],
    });
  };

  const updateInstruction = (index: number, text: string) => {
    const updated = [...template.instructions];
    updated[index] = text;
    onChange({ ...template, instructions: updated });
  };

  const removeInstruction = (index: number) => {
    const updated = template.instructions.filter((_, i) => i !== index);
    onChange({ ...template, instructions: updated });
  };

  const inputClass =
    'w-full px-3 py-2 rounded-md border border-[#d4d4cc] bg-white text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-1 focus:ring-[#1b365d] focus:border-[#1b365d]';
  const labelClass =
    'block text-[11px] font-semibold text-neutral-600 uppercase tracking-wider mb-1';

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-20 md:pb-10">
      {/* Page Heading */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#e2e2dc]">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1c1917]">
            Template &amp; Paper Setup
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Set institution header, exam details, instructions, and page typography.
          </p>
        </div>
        <button
          onClick={onNext}
          className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#1b365d] hover:bg-[#142847] text-white text-sm font-medium transition-colors"
        >
          <span>Next: Add Questions</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: Institution, Metadata, Instructions */}
        <div className="lg:col-span-2 space-y-5">
          {/* Institution */}
          <section className="bg-white rounded-lg border border-[#e2e2dc] p-4 sm:p-5 space-y-4">
            <h2 className="text-sm font-semibold text-neutral-900 pb-2.5 border-b border-[#ecece6]">
              Institution &amp; Header
            </h2>

            <div className="space-y-3.5">
              <div>
                <label className={labelClass}>School / College Name</label>
                <input
                  type="text"
                  value={template.institution.name}
                  onChange={(e) => updateInstitution({ name: e.target.value })}
                  placeholder="e.g. RVS Classes"
                  className={`${inputClass} font-medium`}
                />
              </div>

              <div>
                <label className={labelClass}>Subtitle / Affiliation</label>
                <input
                  type="text"
                  value={template.institution.subHeader || ''}
                  onChange={(e) => updateInstitution({ subHeader: e.target.value })}
                  placeholder="Optional affiliation or address line"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Examination Title</label>
                <input
                  type="text"
                  value={template.examTitle}
                  onChange={(e) => onChange({ ...template, examTitle: e.target.value })}
                  placeholder="e.g. Mid-Term Examination 2026"
                  className={`${inputClass} font-medium`}
                />
              </div>

              <div className="pt-1">
                <label className={labelClass}>Logo (optional)</label>
                <div className="flex flex-wrap items-center gap-3">
                  {template.institution.logoUrl ? (
                    <div className="relative w-12 h-12 rounded border border-[#e2e2dc] p-1 bg-white flex items-center justify-center">
                      <img
                        src={template.institution.logoUrl}
                        alt="Logo"
                        className="max-h-full max-w-full object-contain"
                      />
                      <button
                        onClick={() => updateInstitution({ logoUrl: '' })}
                        className="absolute -top-1.5 -right-1.5 bg-neutral-800 text-white rounded-full p-0.5 hover:bg-red-700"
                        title="Remove logo"
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="w-12 h-12 rounded border border-dashed border-[#c8c8bf] flex items-center justify-center text-neutral-400">
                      <ImageIcon className="w-4 h-4" />
                    </div>
                  )}

                  <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#d4d4cc] bg-[#fafaf8] hover:bg-[#f0f0ec] text-xs font-medium text-neutral-700">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Image</span>
                    <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                  </label>

                  {template.institution.logoUrl && (
                    <select
                      value={template.institution.logoPosition}
                      onChange={(e) =>
                        updateInstitution({
                          logoPosition: e.target.value as ExamTemplate['institution']['logoPosition'],
                        })
                      }
                      className="rounded-md border border-[#d4d4cc] px-2 py-1.5 text-xs bg-white text-neutral-700"
                    >
                      <option value="left">Left side</option>
                      <option value="center">Right side</option>
                      <option value="both">Both sides</option>
                    </select>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Exam Details */}
          <section className="bg-white rounded-lg border border-[#e2e2dc] p-4 sm:p-5 space-y-4">
            <h2 className="text-sm font-semibold text-neutral-900 pb-2.5 border-b border-[#ecece6]">
              Paper Metadata
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className={labelClass}>Subject</label>
                <input
                  type="text"
                  value={template.metadata.subject}
                  onChange={(e) => updateMetadata({ subject: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Class / Grade</label>
                <input
                  type="text"
                  value={template.metadata.gradeClass}
                  onChange={(e) => updateMetadata({ gradeClass: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Time Allowed</label>
                <input
                  type="text"
                  value={template.metadata.duration}
                  onChange={(e) => updateMetadata({ duration: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Maximum Marks</label>
                <input
                  type="number"
                  value={template.metadata.maxMarks}
                  onChange={(e) =>
                    updateMetadata({ maxMarks: parseInt(e.target.value, 10) || 0 })
                  }
                  className={`${inputClass} tabular-nums font-medium`}
                />
              </div>
            </div>

            <label className="flex items-center justify-between gap-3 pt-3 border-t border-[#ecece6] cursor-pointer">
              <div>
                <span className="text-sm font-medium text-neutral-800 block">
                  Student name &amp; roll number strip
                </span>
                <span className="text-xs text-neutral-500">
                  Prints blank boxes for name, roll number, and section on page 1.
                </span>
              </div>
              <input
                type="checkbox"
                checked={template.metadata.showStudentDetailsBox}
                onChange={(e) =>
                  updateMetadata({ showStudentDetailsBox: e.target.checked })
                }
                className="w-4 h-4 accent-[#1b365d]"
              />
            </label>
          </section>

          {/* Instructions */}
          <section className="bg-white rounded-lg border border-[#e2e2dc] p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-[#ecece6]">
              <h2 className="text-sm font-semibold text-neutral-900">
                General Instructions
              </h2>
              <button
                onClick={addInstruction}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#d4d4cc] hover:bg-[#f4f4f1] text-xs font-medium text-neutral-700"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Line
              </button>
            </div>
            <div className="space-y-2">
              {template.instructions.map((inst, index) => (
                <div key={index} className="flex items-center gap-2">
                  <span className="w-5 text-xs text-neutral-400 text-right tabular-nums flex-shrink-0">
                    {index + 1}.
                  </span>
                  <input
                    type="text"
                    value={inst}
                    onChange={(e) => updateInstruction(index, e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded-md border border-[#d4d4cc] text-xs sm:text-[13px] text-neutral-800 focus:outline-none focus:ring-1 focus:ring-[#1b365d]"
                  />
                  <button
                    onClick={() => removeInstruction(index)}
                    className="p-1.5 text-neutral-400 hover:text-red-700 rounded"
                    aria-label="Remove instruction"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {template.instructions.length === 0 && (
                <p className="text-xs text-neutral-400 py-2">
                  No instructions added. Click &ldquo;Add Line&rdquo; to include exam guidelines.
                </p>
              )}
            </div>
          </section>
        </div>

        {/* Right: Layout & Typography */}
        <div className="space-y-5">
          <section className="bg-white rounded-lg border border-[#e2e2dc] p-4 sm:p-5 space-y-5">
            <h2 className="text-sm font-semibold text-neutral-900 pb-2.5 border-b border-[#ecece6]">
              Page &amp; Typography
            </h2>

            <div>
              <label className={labelClass}>Column Layout</label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'single', label: 'Single Column' },
                    { id: 'two-column', label: 'Two Columns' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateStyling({ columnLayout: opt.id })}
                    className={`py-2 px-2 rounded-md border text-xs font-medium transition-colors ${
                      template.styling.columnLayout === opt.id
                        ? 'border-[#1b365d] bg-[#1b365d] text-white'
                        : 'border-[#d4d4cc] bg-white text-neutral-700 hover:bg-[#f4f4f1]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className={labelClass}>Margins</label>
              <div className="grid grid-cols-3 gap-2">
                {(['compact', 'normal', 'wide'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => updateStyling({ margins: m })}
                    className={`py-2 px-2 rounded-md border text-xs font-medium capitalize transition-colors ${
                      template.styling.margins === m
                        ? 'border-[#1b365d] bg-[#1b365d] text-white'
                        : 'border-[#d4d4cc] bg-white text-neutral-700 hover:bg-[#f4f4f1]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className={labelClass}>Font Family</label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'serif', label: 'Serif', cls: 'font-serif' },
                    { id: 'sans', label: 'Sans', cls: 'font-sans' },
                    { id: 'hindi', label: 'हिंदी', cls: 'font-sans' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => updateStyling({ fontFamily: f.id })}
                    className={`py-2 px-2 rounded-md border text-xs font-medium transition-colors ${f.cls} ${
                      template.styling.fontFamily === f.id
                        ? 'border-[#1b365d] bg-[#1b365d] text-white'
                        : 'border-[#d4d4cc] bg-white text-neutral-700 hover:bg-[#f4f4f1]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className={labelClass}>Font Size</label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'sm', label: 'Small' },
                    { id: 'base', label: 'Standard' },
                    { id: 'lg', label: 'Large' },
                  ] as const
                ).map((sz) => (
                  <button
                    key={sz.id}
                    type="button"
                    onClick={() => updateStyling({ fontSize: sz.id })}
                    className={`py-2 px-2 rounded-md border text-xs font-medium transition-colors ${
                      template.styling.fontSize === sz.id
                        ? 'border-[#1b365d] bg-[#1b365d] text-white'
                        : 'border-[#d4d4cc] bg-white text-neutral-700 hover:bg-[#f4f4f1]'
                    }`}
                  >
                    {sz.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-[#ecece6] space-y-2.5">
              <div>
                <label className={labelClass}>Watermark Text (optional)</label>
                <input
                  type="text"
                  value={template.styling.watermarkText || ''}
                  onChange={(e) => updateStyling({ watermarkText: e.target.value })}
                  placeholder="Leave blank for no watermark"
                  className={inputClass}
                />
              </div>
              {template.styling.watermarkText && (
                <div>
                  <div className="flex justify-between text-[11px] text-neutral-500 mb-1 tabular-nums">
                    <span>Opacity</span>
                    <span>{Math.round(template.styling.watermarkOpacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.03"
                    max="0.2"
                    step="0.01"
                    value={template.styling.watermarkOpacity}
                    onChange={(e) =>
                      updateStyling({ watermarkOpacity: parseFloat(e.target.value) })
                    }
                    className="w-full accent-[#1b365d]"
                  />
                </div>
              )}
            </div>
          </section>

          <button
            onClick={onNext}
            className="w-full py-2.5 rounded-md bg-[#1b365d] hover:bg-[#142847] text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors"
          >
            <span>Continue to Paste Questions</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mobile bottom action bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 px-3 py-2.5 bg-white border-t border-[#e2e2dc] z-40 flex items-center justify-between gap-3">
        <span className="text-xs text-neutral-600 truncate">
          {template.metadata.subject || 'Untitled exam'}
        </span>
        <button
          onClick={onNext}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#1b365d] text-white text-xs font-medium flex-shrink-0"
        >
          <span>Next</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
