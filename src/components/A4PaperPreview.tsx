'use client';

import React, { useMemo, useRef, useState, useEffect, useLayoutEffect } from 'react';
import { ExamPaper, ExamSection, QuestionItem, ElementOverride } from '@/types/exam';
import { MathRenderer } from './MathRenderer';
import { RotateCcw, AlignLeft, AlignCenter, AlignRight } from 'lucide-react';

export const A4_WIDTH_PX = 794;
export const A4_HEIGHT_PX = 1123;

const PAGE_DIMS: Record<'A4' | 'Letter' | 'Legal', { w: number; h: number; label: string }> = {
  A4: { w: 794, h: 1123, label: 'A4 · 210 × 297 mm' },
  Letter: { w: 816, h: 1056, label: 'Letter · 8.5 × 11 in' },
  Legal: { w: 816, h: 1344, label: 'Legal · 8.5 × 14 in' },
};

interface ScaledSheetProps {
  children: React.ReactNode;
  scaleMode: 'fit' | number;
  maxFitScale?: number;
  pageWidthPx?: number;
  pageHeightPx?: number;
  sizeLabel?: string;
  pageLabel?: string;
  pageNumber?: number;
  onFitScaleChange?: (fitScale: number) => void;
  className?: string;
}

export const ScaledSheet: React.FC<ScaledSheetProps> = ({
  children,
  scaleMode,
  maxFitScale = 1,
  pageWidthPx = A4_WIDTH_PX,
  pageHeightPx = A4_HEIGHT_PX,
  sizeLabel = 'A4 · 210 × 297 mm',
  pageLabel,
  pageNumber,
  onFitScaleChange,
  className = '',
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(pageWidthPx);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const viewport =
      (el.closest('[data-preview-viewport]') as HTMLElement | null) || el.parentElement;
    if (!viewport) return;

    const update = () => {
      const styles = window.getComputedStyle(viewport);
      const padX = parseFloat(styles.paddingLeft || '0') + parseFloat(styles.paddingRight || '0');
      const available = Math.max(220, viewport.clientWidth - padX);
      setContainerWidth(available);
      const fit = Math.min(maxFitScale, Math.max(0.28, (available - 4) / pageWidthPx));
      onFitScaleChange?.(fit);
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(viewport);
    window.addEventListener('resize', update);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [maxFitScale, pageWidthPx, onFitScaleChange]);

  const computedScale =
    scaleMode === 'fit'
      ? Math.min(maxFitScale, Math.max(0.28, (containerWidth - 4) / pageWidthPx))
      : scaleMode;

  const scaledW = Math.round(pageWidthPx * computedScale);
  const scaledH = Math.round(pageHeightPx * computedScale);

  return (
    <div
      ref={hostRef}
      data-sheet-page={pageNumber}
      className={`flex flex-col print-reset ${className}`}
      style={{
        width: `${Math.max(scaledW, containerWidth)}px`,
        flexShrink: 0,
      }}
    >
      {pageLabel && (
        <div
          className="print:hidden flex items-center justify-between text-[11px] font-medium text-[#57534e] mb-1.5 px-0.5 tabular-nums mx-auto"
          style={{ width: `${scaledW}px`, maxWidth: '100%' }}
        >
          <span>{pageLabel}</span>
          <span>{sizeLabel}</span>
        </div>
      )}
      <div
        className="a4-scale-frame relative mx-auto"
        style={{
          width: `${scaledW}px`,
          height: `${scaledH}px`,
          flexShrink: 0,
        }}
      >
        <div
          className="a4-scale-inner"
          style={{
            width: `${pageWidthPx}px`,
            height: `${pageHeightPx}px`,
            transform: `scale(${computedScale})`,
            transformOrigin: 'top left',
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
};

type FlowBlock =
  | { kind: 'section-header'; key: string; elementId: string; section: ExamSection }
  | {
      kind: 'question';
      key: string;
      elementId: string;
      sectionId: string;
      question: QuestionItem;
    };

export interface InlineTextPatch {
  type: 'institution-name' | 'exam-title' | 'section-title' | 'question-text';
  sectionId?: string;
  questionId?: string;
  value: string;
}

interface A4PaperPreviewProps {
  paper: ExamPaper;
  scale?: 'fit' | number;
  maxFitScale?: number;
  showAnswerKey?: boolean;
  interactive?: boolean;
  activeScaleValue?: number;
  onUpdateOverride?: (elementId: string, override: ElementOverride | null) => void;
  onInlineTextEdit?: (patch: InlineTextPatch) => void;
  onPageCountChange?: (count: number) => void;
  onFitScaleChange?: (fitScale: number) => void;
  exportContainerId?: string;
}

const getPaddingPx = (margins: ExamPaper['template']['styling']['margins']) => {
  if (margins === 'compact') return { top: 38, bottom: 42, x: 40 };
  if (margins === 'wide') return { top: 58, bottom: 60, x: 64 };
  return { top: 48, bottom: 52, x: 52 };
};

export const A4PaperPreview: React.FC<A4PaperPreviewProps> = ({
  paper,
  scale = 'fit',
  maxFitScale = 1,
  showAnswerKey = false,
  interactive = false,
  activeScaleValue = 1,
  onUpdateOverride,
  onInlineTextEdit,
  onPageCountChange,
  onFitScaleChange,
  exportContainerId = 'printable-exam-paper',
}) => {
  const { template, sections, layoutOverrides = {} } = paper;
  const pageDims = PAGE_DIMS[template.styling.pageSize || 'A4'] || PAGE_DIMS.A4;
  const lowInk = Boolean(template.styling.lowInkMode);
  const padding = getPaddingPx(template.styling.margins);
  const contentWidth = pageDims.w - padding.x * 2;
  const footerHeight = 36;
  const usablePageHeight = pageDims.h - padding.top - padding.bottom - footerHeight;

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const dragRef = useRef<{
    id: string;
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    origDx: number;
    origDy: number;
    origWidthPct: number;
  } | null>(null);

  useEffect(() => {
    if (!interactive) setSelectedId(null);
  }, [interactive]);

  // Global pointer drag & resize handler
  useEffect(() => {
    if (!interactive || !onUpdateOverride) return;

    const handleMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const denom = Math.max(0.2, activeScaleValue);
      const rawDx = (e.clientX - drag.startX) / denom;
      const rawDy = (e.clientY - drag.startY) / denom;

      const cur = layoutOverrides[drag.id] || {};
      if (drag.mode === 'move') {
        onUpdateOverride(drag.id, {
          ...cur,
          dx: Math.round(drag.origDx + rawDx),
          dy: Math.round(drag.origDy + rawDy),
        });
      } else {
        const deltaPct = (rawDx / contentWidth) * 100;
        const nextWidth = Math.max(35, Math.min(100, Math.round(drag.origWidthPct + deltaPct)));
        onUpdateOverride(drag.id, {
          ...cur,
          widthPct: nextWidth,
        });
      }
    };

    const handleUp = () => {
      dragRef.current = null;
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [interactive, activeScaleValue, contentWidth, layoutOverrides, onUpdateOverride]);

  const beginDrag = (
    e: React.PointerEvent,
    id: string,
    mode: 'move' | 'resize'
  ) => {
    if (!interactive || !onUpdateOverride) return;
    if ((e.target as HTMLElement).isContentEditable) return;
    e.stopPropagation();
    setSelectedId(id);
    const cur = layoutOverrides[id] || {};
    dragRef.current = {
      id,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      origDx: cur.dx || 0,
      origDy: cur.dy || 0,
      origWidthPct: cur.widthPct || 100,
    };
  };

  const fontFamilyCss =
    template.styling.fontFamily === 'serif'
      ? "'Georgia', 'Times New Roman', serif"
      : template.styling.fontFamily === 'hindi'
      ? "'Noto Sans Devanagari', 'Nirmala UI', 'Mangal', system-ui, sans-serif"
      : "var(--font-geist-sans), system-ui, -apple-system, 'Segoe UI', sans-serif";

  const baseFontSizePx =
    template.styling.fontSize === 'sm' ? 12.5 : template.styling.fontSize === 'lg' ? 15.5 : 13.5;

  // Flatten visible sections + questions into ordered printable blocks
  const blocks: FlowBlock[] = useMemo(() => {
    const list: FlowBlock[] = [];
    for (const sec of sections) {
      // Respect hideTitle or empty title so user can completely hide sections on paper
      if (!sec.hideTitle && sec.title.trim()) {
        list.push({
          kind: 'section-header',
          key: `hdr-${sec.id}`,
          elementId: `sec-${sec.id}`,
          section: sec,
        });
      }
      for (const q of sec.questions) {
        list.push({
          kind: 'question',
          key: `q-${sec.id}-${q.id}`,
          elementId: `q-${q.id}`,
          sectionId: sec.id,
          question: q,
        });
      }
    }
    return list;
  }, [sections]);

  const measureHeaderRef = useRef<HTMLDivElement>(null);
  const measureEndMarkerRef = useRef<HTMLDivElement>(null);
  const measureBlockRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const [pages, setPages] = useState<FlowBlock[][]>([blocks]);

  useLayoutEffect(() => {
    const headerH = (measureHeaderRef.current?.offsetHeight || 200) + 14;
    const endMarkerH = (measureEndMarkerRef.current?.offsetHeight || 40) + 16;
    const continuationHeaderH = 38;

    const heights = blocks.map((b) => {
      const el = measureBlockRefs.current[b.key];
      const h = el ? el.offsetHeight : 60;
      const gap = b.kind === 'section-header' ? 8 : 12;
      return h + gap;
    });

    const isTwoCol = template.styling.columnLayout === 'two-column';
    const nextPages: FlowBlock[][] = [];
    let currentPage: FlowBlock[] = [];
    let used = headerH;

    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];
      const blockH = isTwoCol ? Math.ceil(heights[i] * 0.58) : heights[i];

      const nextBlockH =
        block.kind === 'section-header' && i + 1 < blocks.length
          ? isTwoCol
            ? Math.ceil(heights[i + 1] * 0.58)
            : heights[i + 1]
          : 0;

      const needed = block.kind === 'section-header' ? blockH + nextBlockH : blockH;

      if (currentPage.length > 0 && used + needed > usablePageHeight) {
        nextPages.push(currentPage);
        currentPage = [];
        used = continuationHeaderH;
      }

      currentPage.push(block);
      used += blockH;
    }

    if (currentPage.length > 0 && used + endMarkerH > usablePageHeight) {
      if (currentPage.length > 1) {
        const last = currentPage.pop()!;
        nextPages.push(currentPage);
        currentPage = [last];
      }
    }

    if (currentPage.length > 0 || nextPages.length === 0) {
      nextPages.push(currentPage);
    }

    setPages(nextPages);
    onPageCountChange?.(nextPages.length);
  }, [blocks, usablePageHeight, template, showAnswerKey, onPageCountChange]);

  const getOverrideStyle = (id: string): React.CSSProperties => {
    const ov = layoutOverrides[id];
    if (!ov) return {};
    const style: React.CSSProperties = {};
    if (ov.dx || ov.dy) {
      style.transform = `translate(${ov.dx || 0}px, ${ov.dy || 0}px)`;
    }
    if (ov.widthPct && ov.widthPct < 100) {
      style.width = `${ov.widthPct}%`;
    }
    if (ov.fontSizeScale && ov.fontSizeScale !== 1) {
      style.fontSize = `${Math.round(baseFontSizePx * ov.fontSizeScale * 10) / 10}px`;
    }
    if (ov.textAlign) {
      style.textAlign = ov.textAlign;
    }
    return style;
  };

  /** Wraps any printable block so it becomes draggable/resizable in interactive Move mode */
  const wrapEditable = (
    elementId: string,
    children: React.ReactNode,
    extraClass = ''
  ) => {
    const ov = layoutOverrides[elementId];
    const isSelected = interactive && selectedId === elementId;
    const style = getOverrideStyle(elementId);

    if (!interactive) {
      return (
        <div style={style} className={extraClass}>
          {children}
        </div>
      );
    }

    return (
      <div
        onPointerDown={(e) => beginDrag(e, elementId, 'move')}
        onClick={(e) => {
          e.stopPropagation();
          setSelectedId(elementId);
        }}
        style={{
          ...style,
          position: 'relative',
          zIndex: isSelected ? 40 : undefined,
        }}
        className={`${extraClass} group cursor-move transition-shadow ${
          isSelected
            ? 'outline outline-2 outline-[#1b365d] outline-offset-2 bg-[#1b365d]/[0.03]'
            : 'hover:outline hover:outline-1 hover:outline-dashed hover:outline-[#1b365d]/60 hover:outline-offset-1'
        }`}
      >
        {children}

        {/* Right-edge resize handle */}
        {isSelected && (
          <div
            onPointerDown={(e) => beginDrag(e, elementId, 'resize')}
            title="Drag to resize width"
            className="print:hidden absolute top-1/2 -right-2.5 -translate-y-1/2 w-2.5 h-8 rounded-full bg-[#1b365d] border-2 border-white shadow cursor-ew-resize"
          />
        )}

        {/* Selected element floating micro-inspector */}
        {isSelected && onUpdateOverride && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className="print:hidden absolute -top-9 left-0 flex items-center gap-1 px-1.5 py-1 rounded bg-[#1c1917] text-white text-[10px] shadow-lg whitespace-nowrap z-50"
          >
            <button
              type="button"
              onClick={() =>
                onUpdateOverride(elementId, {
                  ...(ov || {}),
                  fontSizeScale: Math.max(0.7, Math.round(((ov?.fontSizeScale || 1) - 0.1) * 10) / 10),
                })
              }
              className="px-1.5 py-0.5 rounded hover:bg-white/15 font-semibold"
              title="Smaller font"
            >
              A−
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateOverride(elementId, {
                  ...(ov || {}),
                  fontSizeScale: Math.min(1.6, Math.round(((ov?.fontSizeScale || 1) + 0.1) * 10) / 10),
                })
              }
              className="px-1.5 py-0.5 rounded hover:bg-white/15 font-semibold"
              title="Larger font"
            >
              A+
            </button>
            <span className="w-px h-3 bg-white/20 mx-0.5" />
            <button
              type="button"
              onClick={() => onUpdateOverride(elementId, { ...(ov || {}), textAlign: 'left' })}
              className={`p-0.5 rounded hover:bg-white/15 ${ov?.textAlign === 'left' ? 'bg-white/20' : ''}`}
              title="Align left"
            >
              <AlignLeft className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateOverride(elementId, { ...(ov || {}), textAlign: 'center' })}
              className={`p-0.5 rounded hover:bg-white/15 ${ov?.textAlign === 'center' ? 'bg-white/20' : ''}`}
              title="Align center"
            >
              <AlignCenter className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateOverride(elementId, { ...(ov || {}), textAlign: 'right' })}
              className={`p-0.5 rounded hover:bg-white/15 ${ov?.textAlign === 'right' ? 'bg-white/20' : ''}`}
              title="Align right"
            >
              <AlignRight className="w-3 h-3" />
            </button>
            <span className="w-px h-3 bg-white/20 mx-0.5" />
            <button
              type="button"
              onClick={() => onUpdateOverride(elementId, null)}
              className="p-0.5 rounded hover:bg-red-500/80"
              title="Reset position & size"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>
    );
  };

  /** Renders ruled lines, blank box, or dot-grid space beneath a question */
  const renderAnswerSpace = (q: QuestionItem) => {
    const globalEnabled = Boolean(template.styling.answerSpaceEnabled);
    const lines =
      q.answerLines !== undefined
        ? q.answerLines
        : globalEnabled
        ? template.styling.answerSpaceLines ?? 3
        : 0;

    if (!lines || lines <= 0) return null;
    const styleKind = template.styling.answerSpaceStyle || 'lines';
    const lineHeightPx = 28;
    const totalH = lines * lineHeightPx;

    if (styleKind === 'blank') {
      return (
        <div
          className={`mt-2.5 ml-6 rounded-[2px] border ${
            lowInk ? 'border-black' : 'border-neutral-300'
          }`}
          style={{ height: `${totalH}px` }}
        />
      );
    }

    if (styleKind === 'grid') {
      return (
        <div
          className={`mt-2.5 ml-6 border ${lowInk ? 'border-black' : 'border-neutral-300'}`}
          style={{
            height: `${totalH}px`,
            backgroundImage:
              'linear-gradient(to right, #d4d4d4 1px, transparent 1px), linear-gradient(to bottom, #d4d4d4 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        />
      );
    }

    // Default: crisp ruled lines
    return (
      <div className="mt-2 ml-6">
        {Array.from({ length: lines }).map((_, idx) => (
          <div
            key={idx}
            className={`border-b ${lowInk ? 'border-black' : 'border-neutral-400'}`}
            style={{ height: `${lineHeightPx}px` }}
          />
        ))}
      </div>
    );
  };

  const renderHeader = () => (
    <div
      className="exam-paper-header pb-3 mb-4 border-b-2 border-neutral-900 text-center"
      style={{ fontFamily: fontFamilyCss }}
    >
      <div className="flex items-center justify-between gap-4">
        {template.institution.logoUrl &&
          (template.institution.logoPosition === 'left' ||
            template.institution.logoPosition === 'both') && (
            <div className="w-16 h-16 flex-shrink-0 flex items-center justify-center">
              <img
                src={template.institution.logoUrl}
                alt="Institution Logo"
                className="max-h-16 max-w-16 object-contain"
              />
            </div>
          )}

        <div className="flex-1 text-center min-w-0">
          <h1
            className="font-bold uppercase tracking-wide text-neutral-950 leading-tight outline-none"
            style={{ fontSize: '21px' }}
            contentEditable={interactive && Boolean(onInlineTextEdit)}
            suppressContentEditableWarning
            onBlur={(e) =>
              onInlineTextEdit?.({
                type: 'institution-name',
                value: e.currentTarget.textContent || '',
              })
            }
          >
            {template.institution.name || 'INSTITUTION NAME'}
          </h1>
          {template.institution.subHeader && (
            <p className="text-[11px] text-neutral-700 italic mt-0.5">
              {template.institution.subHeader}
            </p>
          )}
          <div className="inline-block border-y border-neutral-900 px-5 py-1 my-2">
            <h2
              className="font-bold uppercase tracking-wider text-neutral-950 outline-none"
              style={{ fontSize: '13.5px' }}
              contentEditable={interactive && Boolean(onInlineTextEdit)}
              suppressContentEditableWarning
              onBlur={(e) =>
                onInlineTextEdit?.({
                  type: 'exam-title',
                  value: e.currentTarget.textContent || '',
                })
              }
            >
              {template.examTitle || 'EXAMINATION'}
            </h2>
          </div>
          {paper.setCode && (
            <div className="mt-0.5">
              <span className="inline-block border border-black px-3 py-0.5 text-[11px] font-bold uppercase tracking-widest text-black">
                SET {paper.setCode}
              </span>
            </div>
          )}
        </div>

        {template.institution.logoUrl &&
          (template.institution.logoPosition === 'center' ||
            template.institution.logoPosition === 'both') && (
            <div className="w-16 h-16 flex-shrink-0 flex items-center justify-center">
              <img
                src={template.institution.logoUrl}
                alt="Institution Logo"
                className="max-h-16 max-w-16 object-contain"
              />
            </div>
          )}
      </div>

      {/* Metadata Bar */}
      <div className="grid grid-cols-2 text-[12.5px] font-semibold pt-2 border-t border-neutral-300 mt-1">
        <div className="text-left space-y-0.5">
          <div>
            <span className="font-bold text-neutral-800">Subject: </span>
            <span className="uppercase text-neutral-950">{template.metadata.subject}</span>
          </div>
          <div>
            <span className="font-bold text-neutral-800">Class: </span>
            <span className="text-neutral-950">{template.metadata.gradeClass}</span>
          </div>
        </div>
        <div className="text-right space-y-0.5 tabular-nums">
          <div>
            <span className="font-bold text-neutral-800">Time Allowed: </span>
            <span className="text-neutral-950">{template.metadata.duration}</span>
          </div>
          <div>
            <span className="font-bold text-neutral-800">Maximum Marks: </span>
            <span className="text-neutral-950 font-bold">{template.metadata.maxMarks}</span>
          </div>
        </div>
      </div>

      {/* Student Roll / Name Box */}
      {template.metadata.showStudentDetailsBox && (
        <div className="mt-2.5 pt-2 border-t border-dashed border-neutral-400 flex items-center justify-between gap-4 text-[11.5px] text-neutral-800">
          <div className="flex items-center gap-1.5 flex-1 min-w-0">
            <span className="font-medium whitespace-nowrap">Student&apos;s Name:</span>
            <span className="border-b border-dotted border-neutral-700 flex-1 h-4"></span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className="font-medium">Roll No:</span>
            <span className="border border-neutral-700 inline-block w-20 h-5"></span>
            <span className="font-medium">Sec:</span>
            <span className="border border-neutral-700 inline-block w-9 h-5"></span>
          </div>
        </div>
      )}

      {/* General Instructions — ONLY shown when user explicitly ticks showInstructions */}
      {Boolean(template.metadata.showInstructions) &&
        template.instructions &&
        template.instructions.length > 0 && (
          <div
            className={`mt-3 text-left text-[11px] px-3 py-2 border ${
              lowInk ? 'bg-white border-black' : 'bg-neutral-50 border-neutral-300'
            }`}
          >
            <p className="font-bold italic text-neutral-900 mb-0.5">General Instructions:</p>
            <ol className="list-decimal list-inside space-y-0.5 text-neutral-800">
              {template.instructions.map((inst, idx) => (
                <li key={idx} className="leading-snug">
                  <span>{inst}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
    </div>
  );

  const renderBlockContent = (block: FlowBlock) => {
    if (block.kind === 'section-header') {
      const sec = block.section;
      return (
        <div className="text-center pt-2 pb-1 mb-2.5 border-b border-neutral-900">
          <h3
            className="font-bold uppercase tracking-wider text-neutral-950 outline-none"
            style={{ fontSize: `${baseFontSizePx}px` }}
            contentEditable={interactive && Boolean(onInlineTextEdit)}
            suppressContentEditableWarning
            onBlur={(e) =>
              onInlineTextEdit?.({
                type: 'section-title',
                sectionId: sec.id,
                value: e.currentTarget.textContent || '',
              })
            }
          >
            {sec.title}
          </h3>
          {sec.description && (
            <p className="text-[11px] text-neutral-700 italic mt-0.5">{sec.description}</p>
          )}
        </div>
      );
    }

    const q = block.question;
    return (
      <div
        className="pb-3"
        style={{
          fontSize: 'inherit',
          lineHeight: 1.5,
          breakInside: 'avoid',
        }}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            {q.passage && (
              <div
                className={`mb-2 px-3 py-2 border text-[12px] leading-relaxed italic ${
                  lowInk ? 'bg-white border-black' : 'bg-neutral-50 border-neutral-300'
                }`}
              >
                <span className="font-bold not-italic text-[10.5px] uppercase tracking-wider block mb-0.5">
                  Read the following passage:
                </span>
                <span className="whitespace-pre-wrap">{q.passage}</span>
              </div>
            )}

            <div>
              <span className="font-bold mr-1.5 tabular-nums text-neutral-950">Q{q.number}.</span>
              <span
                className="text-neutral-950 whitespace-pre-wrap outline-none"
                contentEditable={interactive && Boolean(onInlineTextEdit)}
                suppressContentEditableWarning
                onBlur={(e) => {
                  if (interactive) {
                    onInlineTextEdit?.({
                      type: 'question-text',
                      sectionId: block.sectionId,
                      questionId: q.id,
                      value: e.currentTarget.textContent || '',
                    });
                  }
                }}
              >
                {interactive ? q.text : <MathRenderer text={q.text} />}
              </span>
            </div>

            {q.table && q.table.headers.length > 0 && (
              <table className="my-2 w-full border-collapse text-[12px]">
                <thead>
                  <tr>
                    {q.table.headers.map((h, hIdx) => (
                      <th
                        key={hIdx}
                        className={`border px-2 py-1 text-left font-bold ${
                          lowInk ? 'border-black bg-white' : 'border-neutral-400 bg-neutral-100'
                        }`}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {q.table.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className={`border px-2 py-1 ${
                            lowInk ? 'border-black' : 'border-neutral-400'
                          }`}
                        >
                          <MathRenderer text={cell} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {q.imageUrl && (
              <div className="my-2 max-w-[260px] border border-neutral-300 p-1 bg-white">
                <img
                  src={q.imageUrl}
                  alt={`Diagram for Q${q.number}`}
                  className="w-full max-h-44 object-contain"
                />
              </div>
            )}

            {q.options && q.options.length > 0 && (
              <div
                className={`mt-1.5 pl-6 text-[12.5px] ${
                  q.mcqLayout === 'vertical'
                    ? 'space-y-1'
                    : q.mcqLayout === 'inline'
                    ? 'flex flex-wrap gap-x-6 gap-y-1'
                    : 'grid grid-cols-2 gap-x-4 gap-y-1'
                }`}
              >
                {q.options.map((opt) => (
                  <div key={opt.key} className="flex items-start gap-1.5">
                    <span className="font-semibold text-neutral-900">
                      ({opt.key.toLowerCase()})
                    </span>
                    <span className="text-neutral-900">
                      <MathRenderer text={opt.text} />
                    </span>
                  </div>
                ))}
              </div>
            )}

            {q.hasChoiceOr && q.orQuestionText && (
              <div className="mt-2 pt-0.5">
                <div className="text-center my-1">
                  <span className="font-bold italic text-[11px] tracking-widest text-neutral-700">
                    — OR —
                  </span>
                </div>
                <div className="pl-6 text-neutral-950 whitespace-pre-wrap">
                  <MathRenderer text={q.orQuestionText} />
                </div>
              </div>
            )}

            {/* Answer-on-paper spacing */}
            {renderAnswerSpace(q)}

            {showAnswerKey && q.answerHint && (
              <div className="mt-1.5 ml-6 px-2.5 py-1 bg-neutral-100 border-l-2 border-neutral-800 text-[11.5px] text-neutral-900">
                <span className="font-bold">Answer Key: </span>
                <span>{q.answerHint}</span>
              </div>
            )}
          </div>

          {q.marks !== undefined && (
            <div className="flex-shrink-0 text-right font-bold tabular-nums text-neutral-950 text-[12.5px] pl-2">
              [{q.marks}]
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      id={exportContainerId}
      className="flex flex-col gap-6 w-fit min-w-full mx-auto print-reset"
      onClick={() => {
        if (interactive) setSelectedId(null);
      }}
    >
      {/* Hidden offscreen measurer matching exact printable content width */}
      <div
        aria-hidden="true"
        className="print:hidden pointer-events-none"
        style={{
          position: 'fixed',
          top: -99999,
          left: -99999,
          width: `${contentWidth}px`,
          visibility: 'hidden',
          fontFamily: fontFamilyCss,
          fontSize: `${baseFontSizePx}px`,
        }}
      >
        <div ref={measureHeaderRef}>{renderHeader()}</div>
        {blocks.map((block) => (
          <div
            key={block.key}
            ref={(el) => {
              measureBlockRefs.current[block.key] = el;
            }}
          >
            {renderBlockContent(block)}
          </div>
        ))}
        <div
          ref={measureEndMarkerRef}
          className="text-center mt-4 pt-2 border-t border-neutral-400 text-[11px] font-bold uppercase tracking-widest"
        >
          *** End of Question Paper ***
        </div>
      </div>

      {/* Rendered discrete pages */}
      {pages.map((pageBlocks, pageIdx) => {
        const isFirst = pageIdx === 0;
        const isLast = pageIdx === pages.length - 1;
        const pageNum = pageIdx + 1;

        return (
          <ScaledSheet
            key={`sheet-${pageIdx}`}
            scaleMode={scale}
            maxFitScale={maxFitScale}
            pageWidthPx={pageDims.w}
            pageHeightPx={pageDims.h}
            sizeLabel={pageDims.label}
            pageNumber={pageNum}
            onFitScaleChange={pageIdx === 0 ? onFitScaleChange : undefined}
            pageLabel={pages.length > 1 ? `Page ${pageNum} of ${pages.length}` : 'Page 1 of 1'}
          >
            <div
              className="a4-sheet"
              style={{
                width: `${pageDims.w}px`,
                height: `${pageDims.h}px`,
                paddingTop: `${padding.top}px`,
                paddingBottom: `${padding.bottom}px`,
                paddingLeft: `${padding.x}px`,
                paddingRight: `${padding.x}px`,
                fontFamily: fontFamilyCss,
                fontSize: `${baseFontSizePx}px`,
              }}
            >
              {/* Per-page watermark (respects live opacity slider & Low-Ink mode) */}
              {template.styling.watermarkText &&
                !lowInk &&
                (template.styling.watermarkOpacity ?? 0.08) > 0 && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex items-center justify-center select-none z-0"
                    style={{ opacity: template.styling.watermarkOpacity }}
                  >
                    <span
                      className="font-bold uppercase tracking-[0.22em] text-black text-center"
                      style={{
                        fontSize: '42px',
                        transform: 'rotate(-35deg)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {template.styling.watermarkText}
                    </span>
                  </div>
                )}

              {/* Page body */}
              <div className="relative z-10 h-full flex flex-col">
                {isFirst ? (
                  wrapEditable('header', renderHeader())
                ) : (
                  <div className="flex items-center justify-between text-[10.5px] text-neutral-600 border-b border-neutral-300 pb-1.5 mb-4">
                    <span className="font-semibold uppercase tracking-wide">
                      {template.institution.name}
                    </span>
                    <span className="uppercase">{template.metadata.subject} · Continued</span>
                  </div>
                )}

                <div
                  className={`flex-1 ${
                    template.styling.columnLayout === 'two-column' ? 'columns-2 gap-6' : ''
                  }`}
                >
                  {pageBlocks.map((block) => (
                    <React.Fragment key={block.key}>
                      {wrapEditable(block.elementId, renderBlockContent(block))}
                    </React.Fragment>
                  ))}

                  {isLast &&
                    wrapEditable(
                      'end-marker',
                      <div className="text-center mt-5 pt-2.5 border-t border-neutral-400 text-[11px] text-neutral-700 font-bold uppercase tracking-widest">
                        *** End of Question Paper ***
                      </div>
                    )}
                </div>

                <div className="mt-auto pt-2 border-t border-neutral-200 flex items-center justify-between text-[10px] text-neutral-500 tabular-nums">
                  <span>{template.examTitle}</span>
                  <span>
                    Page {pageNum} of {pages.length}
                  </span>
                </div>
              </div>
            </div>
          </ScaledSheet>
        );
      })}
    </div>
  );
};
