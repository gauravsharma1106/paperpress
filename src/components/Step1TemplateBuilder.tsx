'use client';

import React, { useState, useEffect } from 'react';
import { ExamTemplate, PageSize } from '@/types/exam';
import {
  loadSavedTemplates,
  addOrUpdateTemplate,
  deleteSavedTemplate,
} from '@/lib/storage';
import { useAuth } from './AuthProvider';
import { pushLocalLibraryToCloud } from '@/lib/cloud-sync';
import {
  Plus,
  Trash2,
  Upload,
  Image as ImageIcon,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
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
  const { user, libraryVersion, openAuthModal } = useAuth();
  const [savedTemplates, setSavedTemplates] = useState<ExamTemplate[]>([]);
  const [templateName, setTemplateName] = useState('');
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    setSavedTemplates(loadSavedTemplates());
  }, [libraryVersion]);

  const handleSaveTemplate = () => {
    const label = templateName.trim() || `${template.institution.name || 'Exam'} — ${template.metadata.maxMarks}M`;
    const updated = addOrUpdateTemplate(template, label);
    setSavedTemplates(updated);
    setTemplateName('');
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2000);
    if (user) {
      pushLocalLibraryToCloud(user.id).catch(() => {});
    } else {
      openAuthModal('Saved locally! Sign in optionally to sync this template across your phone & PC.');
    }
  };

  const handleLoadTemplate = (tpl: ExamTemplate) => {
    onChange(JSON.parse(JSON.stringify(tpl)));
  };

  const handleDeleteTemplate = (id: string) => {
    setSavedTemplates(deleteSavedTemplate(id));
  };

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
    'w-full px-3 py-2 rounded-md border border-[#d6d0c4] bg-white text-sm text-[#1c1917] placeholder:text-[#a8a29e] focus:outline-none focus:ring-1 focus:ring-[#1b365d] focus:border-[#1b365d]';
  const labelClass =
    'block text-[11px] font-semibold text-[#57534e] uppercase tracking-wider mb-1';

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-20 md:pb-10">
      {/* Page Heading */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#e0dbd1]">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1c1917]">
            Template &amp; Paper Setup
          </h1>
          <p className="text-sm text-[#57534e] mt-0.5">
            Set institution header, exam details, page size, print options, and save reusable templates.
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

      {/* Saved Templates Strip */}
      <section className="bg-[#fffefc] rounded-lg border border-[#e0dbd1] p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-[#1b365d]" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#44403c]">
              Saved Templates ({savedTemplates.length})
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              placeholder="e.g. Unit Test 20M"
              className="px-2.5 py-1 rounded-md border border-[#d6d0c4] text-xs w-44 sm:w-52 bg-white"
            />
            <button
              onClick={handleSaveTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#1b365d] hover:bg-[#142847] text-white text-xs font-medium whitespace-nowrap"
            >
              {justSaved ? (
                <>
                  <BookmarkCheck className="w-3.5 h-3.5" /> Saved
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" /> Save Current
                </>
              )}
            </button>
          </div>
        </div>

        {savedTemplates.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {savedTemplates.map((tpl) => (
              <div
                key={tpl.id}
                className="inline-flex items-center rounded-md border border-[#d6d0c4] bg-[#faf8f4] overflow-hidden text-xs"
              >
                <button
                  onClick={() => handleLoadTemplate(tpl)}
                  className="px-2.5 py-1.5 hover:bg-[#e9e4da] text-[#1c1917] font-medium"
                  title="Load this template"
                >
                  {tpl.name}
                </button>
                <button
                  onClick={() => handleDeleteTemplate(tpl.id)}
                  className="px-1.5 py-1.5 text-[#a8a29e] hover:text-red-700 hover:bg-red-50 border-l border-[#e0dbd1]"
                  aria-label="Delete template"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#78716c]">
            Save your school branding once to reuse it across exams in one click.
          </p>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: Institution, Metadata, Instructions */}
        <div className="lg:col-span-2 space-y-5">
          <section className="bg-[#fffefc] rounded-lg border border-[#e0dbd1] p-4 sm:p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#1c1917] pb-2.5 border-b border-[#ece7dd]">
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
                  placeholder="e.g. Mid-Term Examination 2027"
                  className={`${inputClass} font-medium`}
                />
              </div>

              <div className="pt-1">
                <label className={labelClass}>Logo (optional)</label>
                <div className="flex flex-wrap items-center gap-3">
                  {template.institution.logoUrl ? (
                    <div className="relative w-12 h-12 rounded border border-[#e0dbd1] p-1 bg-white flex items-center justify-center">
                      <img
                        src={template.institution.logoUrl}
                        alt="Logo"
                        className="max-h-full max-w-full object-contain"
                      />
                      <button
                        onClick={() => updateInstitution({ logoUrl: '' })}
                        className="absolute -top-1.5 -right-1.5 bg-[#1c1917] text-white rounded-full p-0.5 hover:bg-red-700"
                        title="Remove logo"
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="w-12 h-12 rounded border border-dashed border-[#c7c0b2] flex items-center justify-center text-[#a8a29e]">
                      <ImageIcon className="w-4 h-4" />
                    </div>
                  )}

                  <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#d6d0c4] bg-[#faf8f4] hover:bg-[#e9e4da] text-xs font-medium text-[#44403c]">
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
                      className="rounded-md border border-[#d6d0c4] px-2 py-1.5 text-xs bg-white text-[#44403c]"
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

          <section className="bg-[#fffefc] rounded-lg border border-[#e0dbd1] p-4 sm:p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#1c1917] pb-2.5 border-b border-[#ece7dd]">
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

            <label className="flex items-center justify-between gap-3 pt-3 border-t border-[#ece7dd] cursor-pointer">
              <div>
                <span className="text-sm font-medium text-[#1c1917] block">
                  Student name &amp; roll number strip
                </span>
                <span className="text-xs text-[#78716c]">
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

          <section className="bg-[#fffefc] rounded-lg border border-[#e0dbd1] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#ece7dd]">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={Boolean(template.metadata.showInstructions)}
                  onChange={(e) =>
                    updateMetadata({ showInstructions: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#1b365d] cursor-pointer"
                />
                <span className="text-sm font-semibold text-[#1c1917]">
                  General Instructions
                </span>
                <span className="text-[11px] text-[#78716c] font-normal">
                  ({template.metadata.showInstructions ? 'Shown on paper' : 'Hidden on paper'})
                </span>
              </label>
              <button
                onClick={addInstruction}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#d6d0c4] hover:bg-[#e9e4da] text-xs font-medium text-[#44403c]"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Line
              </button>
            </div>
            <div className={`space-y-2 ${!template.metadata.showInstructions ? 'opacity-55' : ''}`}>
              {template.instructions.map((inst, index) => (
                <div key={index} className="flex items-center gap-2">
                  <span className="w-5 text-xs text-[#a8a29e] text-right tabular-nums flex-shrink-0">
                    {index + 1}.
                  </span>
                  <input
                    type="text"
                    value={inst}
                    onChange={(e) => updateInstruction(index, e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded-md border border-[#d6d0c4] text-xs sm:text-[13px] text-[#1c1917] focus:outline-none focus:ring-1 focus:ring-[#1b365d]"
                  />
                  <button
                    onClick={() => removeInstruction(index)}
                    className="p-1.5 text-[#a8a29e] hover:text-red-700 rounded"
                    aria-label="Remove instruction"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right: Layout, Page Size, Print Modes & Typography */}
        <div className="space-y-5">
          <section className="bg-[#fffefc] rounded-lg border border-[#e0dbd1] p-4 sm:p-5 space-y-5">
            <h2 className="text-sm font-semibold text-[#1c1917] pb-2.5 border-b border-[#ece7dd]">
              Page &amp; Print Settings
            </h2>

            <div>
              <label className={labelClass}>Paper Size</label>
              <div className="grid grid-cols-3 gap-2">
                {(['A4', 'Letter', 'Legal'] as PageSize[]).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => updateStyling({ pageSize: sz })}
                    className={`py-2 px-2 rounded-md border text-xs font-medium transition-colors ${
                      (template.styling.pageSize || 'A4') === sz
                        ? 'border-[#1b365d] bg-[#1b365d] text-white'
                        : 'border-[#d6d0c4] bg-white text-[#44403c] hover:bg-[#e9e4da]'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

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
                        : 'border-[#d6d0c4] bg-white text-[#44403c] hover:bg-[#e9e4da]'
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
                        : 'border-[#d6d0c4] bg-white text-[#44403c] hover:bg-[#e9e4da]'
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
                        : 'border-[#d6d0c4] bg-white text-[#44403c] hover:bg-[#e9e4da]'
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
                        : 'border-[#d6d0c4] bg-white text-[#44403c] hover:bg-[#e9e4da]'
                    }`}
                  >
                    {sz.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Print optimization toggles */}
            <div className="pt-3 border-t border-[#ece7dd] space-y-2.5">
              <label className="flex items-start justify-between gap-2 cursor-pointer">
                <div>
                  <span className="text-xs font-medium text-[#1c1917] block">
                    Low-Ink / Photocopy-Safe
                  </span>
                  <span className="text-[11px] text-[#78716c]">
                    Pure B&amp;W crisp borders, hides watermark &amp; tint.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(template.styling.lowInkMode)}
                  onChange={(e) => updateStyling({ lowInkMode: e.target.checked })}
                  className="mt-0.5 accent-[#1b365d]"
                />
              </label>

              <label className="flex items-start justify-between gap-2 cursor-pointer">
                <div>
                  <span className="text-xs font-medium text-[#1c1917] block">
                    2-per-page Half-Sheet PDF
                  </span>
                  <span className="text-[11px] text-[#78716c]">
                    Prints 2 side-by-side copies with cut line for quizzes.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(template.styling.halfSheetMode)}
                  onChange={(e) => updateStyling({ halfSheetMode: e.target.checked })}
                  className="mt-0.5 accent-[#1b365d]"
                />
              </label>
            </div>

            <div className="pt-3 border-t border-[#ece7dd] space-y-2.5">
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
                  <div className="flex justify-between text-[11px] text-[#78716c] mb-1 tabular-nums">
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
      <div className="md:hidden fixed bottom-0 left-0 right-0 px-3 pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom))] bg-[#fffefc]/95 backdrop-blur-md border-t border-[#e0dbd1] z-40 flex items-center justify-between gap-3">
        <span className="text-xs text-[#57534e] truncate">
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
