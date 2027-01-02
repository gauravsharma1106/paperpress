'use client';

import React, { useMemo, useRef, useState, useEffect, useLayoutEffect } from 'react';
import { ExamPaper, ExamSection, QuestionItem, ElementOverride } from '@/types/exam';
import { MathRenderer } from './MathRenderer';
import {
  RotateCcw,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignHorizontalJustifyCenter,
  AlignVerticalJustifyCenter,
  Rows3,
} from 'lucide-react';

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
      const rectW = viewport.getBoundingClientRect().width || viewport.clientWidth || window.innerWidth;
      const available = Math.max(180, rectW - padX);
      setContainerWidth(available);
      const fit = Math.min(maxFitScale, Math.max(0.25, (available - 4) / pageWidthPx));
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
      ? Math.min(maxFitScale, Math.max(0.25, (containerWidth - 4) / pageWidthPx))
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

interface GuideLine {
  kind: 'v' | 'h';
  pos: number; // in unscaled sheet pixels
  label?: string;
}

interface GapGuide {
  x: number;
  y1: number;
  y2: number;
  gapPx: number;
}

interface A4PaperPreviewProps {
  paper: ExamPaper;
  scale?: 'fit' | number;
  maxFitScale?: number;
  showAnswerKey?: boolean;
  interactive?: boolean;
  multiSelectMode?: boolean;
  activeScaleValue?: number;
  onCommitOverrides?: (nextOverrides: Record<string, ElementOverride>) => void;
  onUpdateQuestionAnswerLines?: (sectionId: string, questionId: string, lines: number) => void;
  onInlineTextEdit?: (patch: InlineTextPatch) => void;
  onPageCountChange?: (count: number) => void;
  onFitScaleChange?: (fitScale: number) => void;
  onSelectionChange?: (ids: string[]) => void;
  exportContainerId?: string;
}

const getPaddingPx = (margins: ExamPaper['template']['styling']['margins']) => {
  if (margins === 'compact') return { top: 38, bottom: 42, x: 40 };
  if (margins === 'wide') return { top: 58, bottom: 60, x: 64 };
  return { top: 48, bottom: 52, x: 52 };
};

const SNAP_TOL = 6;

export const A4PaperPreview: React.FC<A4PaperPreviewProps> = ({
  paper,
  scale = 'fit',
  maxFitScale = 1,
  showAnswerKey = false,
  interactive = false,
  multiSelectMode = false,
  activeScaleValue = 1,
  onCommitOverrides,
  onUpdateQuestionAnswerLines,
  onInlineTextEdit,
  onPageCountChange,
  onFitScaleChange,
  onSelectionChange,
  exportContainerId = 'printable-exam-paper',
}) => {
  const { template, sections, layoutOverrides = {} } = paper;
  const pageDims = PAGE_DIMS[template.styling.pageSize || 'A4'] || PAGE_DIMS.A4;
  const lowInk = Boolean(template.styling.lowInkMode);
  const padding = getPaddingPx(template.styling.margins);
  const contentWidth = pageDims.w - padding.x * 2;
  const footerHeight = 36;
  const usablePageHeight = pageDims.h - padding.top - padding.bottom - footerHeight;

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  // Inline text editing only activates on DOUBLE-CLICK so single click ALWAYS selects & drags!
  const [editingTextKey, setEditingTextKey] = useState<string | null>(null);
  // Draft overrides during live pointer drag so Undo/Redo pushes ONE clean snapshot on pointerup!
  const [draftOverrides, setDraftOverrides] = useState<Record<string, ElementOverride> | null>(null);
  const [activePageGuides, setActivePageGuides] = useState<{
    pageIdx: number;
    lines: GuideLine[];
    gaps: GapGuide[];
  } | null>(null);

  const effectiveOverrides = draftOverrides || layoutOverrides;
  const suppressClearClickRef = useRef<boolean>(false);

  const sheetRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const elementRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const dragRef = useRef<{
    primaryId: string;
    pageIdx: number;
    ids: string[];
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    moved: boolean;
    toggleOnClick: boolean;
    origOverrides: Record<string, ElementOverride>;
    origRects: Record<string, { left: number; top: number; right: number; bottom: number; width: number; height: number; cx: number; cy: number }>;
    siblingRects: Array<{ id: string; left: number; top: number; right: number; bottom: number; cx: number; cy: number }>;
    latestDraft: Record<string, ElementOverride> | null;
  } | null>(null);

  useEffect(() => {
    if (!interactive) {
      setSelectedIds([]);
      setEditingTextKey(null);
      setActivePageGuides(null);
      setDraftOverrides(null);
    }
  }, [interactive]);

  useEffect(() => {
    onSelectionChange?.(selectedIds);
  }, [selectedIds, onSelectionChange]);

  // Arrow-key nudging, Escape, Ctrl+A, Ctrl+0 for selected elements in Move / Edit mode!
  useEffect(() => {
    if (!interactive || !onCommitOverrides) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        Boolean(editingTextKey) ||
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      if (typing) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        const allIds = Object.keys(elementRefs.current).filter((id) =>
          Boolean(elementRefs.current[id])
        );
        setSelectedIds(allIds);
        return;
      }

      if (selectedIds.length === 0) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        setSelectedIds([]);
        setEditingTextKey(null);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === '0') {
        e.preventDefault();
        const next: Record<string, ElementOverride> = { ...layoutOverrides };
        for (const id of selectedIds) delete next[id];
        onCommitOverrides(next);
        return;
      }

      const step = e.shiftKey ? 10 : 2;
      let ndx = 0;
      let ndy = 0;
      if (e.key === 'ArrowLeft') ndx = -step;
      else if (e.key === 'ArrowRight') ndx = step;
      else if (e.key === 'ArrowUp') ndy = -step;
      else if (e.key === 'ArrowDown') ndy = step;
      else return;

      e.preventDefault();
      e.stopPropagation();
      const next: Record<string, ElementOverride> = { ...layoutOverrides };
      for (const id of selectedIds) {
        const cur = next[id] || {};
        next[id] = {
          ...cur,
          dx: (cur.dx || 0) + ndx,
          dy: (cur.dy || 0) + ndy,
        };
      }
      onCommitOverrides(next);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [interactive, selectedIds, editingTextKey, layoutOverrides, onCommitOverrides]);

  const measureRectInSheet = (el: HTMLElement, sheet: HTMLElement, scaleVal: number) => {
    const er = el.getBoundingClientRect();
    const sr = sheet.getBoundingClientRect();
    const s = Math.max(0.1, scaleVal);
    const left = (er.left - sr.left) / s;
    const top = (er.top - sr.top) / s;
    const width = er.width / s;
    const height = er.height / s;
    return {
      left,
      top,
      right: left + width,
      bottom: top + height,
      width,
      height,
      cx: left + width / 2,
      cy: top + height / 2,
    };
  };

  // Global pointer drag & resize with magnetic center/same-line/equal-spacing snap guides!
  useEffect(() => {
    if (!interactive || !onCommitOverrides) return;

    const handleMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const screenMove = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
      if (!drag.moved && screenMove < 3) return;
      drag.moved = true;
      suppressClearClickRef.current = true;

      const denom = Math.max(0.2, activeScaleValue);
      let dx = (e.clientX - drag.startX) / denom;
      let dy = (e.clientY - drag.startY) / denom;

      const lines: GuideLine[] = [];
      const gaps: GapGuide[] = [];

      if (drag.mode === 'move') {
        const primOrig = drag.origRects[drag.primaryId];
        if (primOrig) {
          const candLeft = primOrig.left + dx;
          const candRight = primOrig.right + dx;
          const candCx = primOrig.cx + dx;
          const candTop = primOrig.top + dy;
          const candBottom = primOrig.bottom + dy;
          const candCy = primOrig.cy + dy;

          // 1. Sheet Horizontal Center snap
          const sheetCx = pageDims.w / 2;
          if (Math.abs(candCx - sheetCx) <= SNAP_TOL) {
            dx += sheetCx - candCx;
            lines.push({ kind: 'v', pos: sheetCx, label: 'Center X' });
          }

          // 2. Sheet Vertical Center snap
          const sheetCy = pageDims.h / 2;
          if (Math.abs(candCy - sheetCy) <= SNAP_TOL) {
            dy += sheetCy - candCy;
            lines.push({ kind: 'h', pos: sheetCy, label: 'Center Y' });
          }

          // 3. Sibling alignment snaps (Center X, Left, Right, Same-Line Mid Y)
          let snappedV = lines.some((l) => l.kind === 'v');
          let snappedH = lines.some((l) => l.kind === 'h');

          for (const sib of drag.siblingRects) {
            if (!snappedV) {
              if (Math.abs(candCx - sib.cx) <= SNAP_TOL) {
                dx += sib.cx - candCx;
                lines.push({ kind: 'v', pos: sib.cx, label: 'Align Center' });
                snappedV = true;
              } else if (Math.abs(candLeft - sib.left) <= SNAP_TOL) {
                dx += sib.left - candLeft;
                lines.push({ kind: 'v', pos: sib.left, label: 'Align Left' });
                snappedV = true;
              } else if (Math.abs(candRight - sib.right) <= SNAP_TOL) {
                dx += sib.right - candRight;
                lines.push({ kind: 'v', pos: sib.right, label: 'Align Right' });
                snappedV = true;
              }
            }
            if (!snappedH) {
              if (Math.abs(candCy - sib.cy) <= SNAP_TOL) {
                dy += sib.cy - candCy;
                lines.push({ kind: 'h', pos: sib.cy, label: 'Same Line' });
                snappedH = true;
              } else if (Math.abs(candTop - sib.top) <= SNAP_TOL) {
                dy += sib.top - candTop;
                lines.push({ kind: 'h', pos: sib.top, label: 'Align Top' });
                snappedH = true;
              }
            }
          }

          // 4. Equal-Spacing vertical gap guides (matches previous two sibling blocks!)
          const above = drag.siblingRects
            .filter((s) => s.bottom <= candTop + 4)
            .sort((a, b) => a.top - b.top);

          if (above.length >= 2) {
            const p2 = above[above.length - 2];
            const p1 = above[above.length - 1];
            const prevGap = Math.round(p1.top - p2.bottom);
            const curGap = candTop - p1.bottom;
            if (prevGap >= 0 && Math.abs(curGap - prevGap) <= SNAP_TOL + 2) {
              if (!snappedH) {
                dy += prevGap - curGap;
                snappedH = true;
              }
              const guideX = Math.max(24, Math.min(pageDims.w - 24, p1.cx));
              gaps.push({ x: guideX, y1: p2.bottom, y2: p1.top, gapPx: prevGap });
              gaps.push({ x: guideX, y1: p1.bottom, y2: p1.bottom + prevGap, gapPx: prevGap });
            }
          }

          // Also check gap against elements BELOW if none above matched
          if (gaps.length === 0) {
            const below = drag.siblingRects
              .filter((s) => s.top >= candBottom - 4)
              .sort((a, b) => a.top - b.top);
            if (above.length >= 1 && below.length >= 1) {
              const pAbove = above[above.length - 1];
              const pBelow = below[0];
              const midTargetTop = pAbove.bottom + (pBelow.top - pAbove.bottom - primOrig.height) / 2;
              if (Math.abs(candTop - midTargetTop) <= SNAP_TOL + 2) {
                if (!snappedH) {
                  dy += midTargetTop - candTop;
                  snappedH = true;
                }
                const eqGap = Math.round((pBelow.top - pAbove.bottom - primOrig.height) / 2);
                const guideX = Math.max(24, Math.min(pageDims.w - 24, primOrig.cx));
                gaps.push({ x: guideX, y1: pAbove.bottom, y2: pAbove.bottom + eqGap, gapPx: eqGap });
                gaps.push({ x: guideX, y1: pBelow.top - eqGap, y2: pBelow.top, gapPx: eqGap });
              }
            }
          }
        }

        const nextAll: Record<string, ElementOverride> = { ...drag.origOverrides };
        for (const id of drag.ids) {
          const cur = drag.origOverrides[id] || {};
          nextAll[id] = {
            ...cur,
            dx: Math.round((cur.dx || 0) + dx),
            dy: Math.round((cur.dy || 0) + dy),
          };
        }
        drag.latestDraft = nextAll;
        setDraftOverrides(nextAll);
        setActivePageGuides({ pageIdx: drag.pageIdx, lines, gaps });
      } else {
        // Resize width simultaneously for all selected elements
        const deltaPct = (dx / contentWidth) * 100;
        const nextAll: Record<string, ElementOverride> = { ...drag.origOverrides };
        for (const id of drag.ids) {
          const cur = drag.origOverrides[id] || {};
          const nextWidth = Math.max(30, Math.min(100, Math.round((cur.widthPct || 100) + deltaPct)));
          nextAll[id] = { ...cur, widthPct: nextWidth };
        }
        drag.latestDraft = nextAll;
        setDraftOverrides(nextAll);
        setActivePageGuides(null);
      }
    };

    const handleUp = () => {
      const drag = dragRef.current;
      dragRef.current = null;
      setActivePageGuides(null);
      if (drag?.moved && drag.latestDraft) {
        onCommitOverrides(drag.latestDraft);
        // Prevent trailing synthetic click from clearing selection!
        setTimeout(() => {
          suppressClearClickRef.current = false;
        }, 60);
      } else if (drag && !drag.moved && drag.toggleOnClick) {
        // Pure click (no drag) in Multi / Shift mode -> toggle off cleanly
        setSelectedIds((prev) => prev.filter((x) => x !== drag.primaryId));
        setTimeout(() => {
          suppressClearClickRef.current = false;
        }, 60);
      }
      setDraftOverrides(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [interactive, activeScaleValue, contentWidth, pageDims.w, pageDims.h, onCommitOverrides]);

  const beginDrag = (
    e: React.PointerEvent,
    id: string,
    pageIdx: number,
    mode: 'move' | 'resize'
  ) => {
    if (!interactive || !onCommitOverrides) return;
    // Only bail out if THIS specific text block is actively in inline-edit mode
    if (editingTextKey && (e.target as HTMLElement).isContentEditable) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();

    const isToggleKey = e.shiftKey || multiSelectMode;
    let nextSelected: string[];
    let toggleOnClick = false;

    if (mode === 'resize') {
      nextSelected = selectedIds.includes(id) ? selectedIds : [id];
    } else if (isToggleKey) {
      if (selectedIds.includes(id)) {
        // Keep it selected for dragging! Only deselect on pointerup if the user didn't drag.
        nextSelected = selectedIds;
        toggleOnClick = true;
      } else {
        nextSelected = [...selectedIds, id];
      }
    } else {
      // Re-clicking an already selected element NEVER clears selection — ready to drag immediately!
      nextSelected = selectedIds.includes(id) ? selectedIds : [id];
    }
    setSelectedIds(nextSelected);
    suppressClearClickRef.current = true;

    const sheet = sheetRefs.current[pageIdx];
    const origRects: Record<
      string,
      { left: number; top: number; right: number; bottom: number; width: number; height: number; cx: number; cy: number }
    > = {};
    const siblingRects: Array<{
      id: string;
      left: number;
      top: number;
      right: number;
      bottom: number;
      cx: number;
      cy: number;
    }> = [];

    if (sheet) {
      Object.entries(elementRefs.current).forEach(([elId, el]) => {
        if (!el || !sheet.contains(el)) return;
        const rect = measureRectInSheet(el, sheet, activeScaleValue);
        if (nextSelected.includes(elId)) {
          origRects[elId] = rect;
        } else {
          siblingRects.push({
            id: elId,
            left: rect.left,
            top: rect.top,
            right: rect.right,
            bottom: rect.bottom,
            cx: rect.cx,
            cy: rect.cy,
          });
        }
      });
    }

    dragRef.current = {
      primaryId: id,
      pageIdx,
      ids: nextSelected,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
      toggleOnClick,
      origOverrides: { ...layoutOverrides },
      origRects,
      siblingRects,
      latestDraft: null,
    };
  };

  // Group / single quick actions from the floating inspector
  const applyToSelected = (fn: (cur: ElementOverride, id: string) => ElementOverride | null) => {
    if (!onCommitOverrides || selectedIds.length === 0) return;
    const next: Record<string, ElementOverride> = { ...layoutOverrides };
    for (const id of selectedIds) {
      const updated = fn(next[id] || {}, id);
      if (updated === null) delete next[id];
      else next[id] = updated;
    }
    onCommitOverrides(next);
  };

  const centerSelectedHorizontally = (pageIdx: number) => {
    const sheet = sheetRefs.current[pageIdx];
    if (!sheet || !onCommitOverrides) return;
    const next: Record<string, ElementOverride> = { ...layoutOverrides };
    const sheetCx = pageDims.w / 2;
    for (const id of selectedIds) {
      const el = elementRefs.current[id];
      if (!el || !sheet.contains(el)) continue;
      const rect = measureRectInSheet(el, sheet, activeScaleValue);
      const cur = next[id] || {};
      next[id] = {
        ...cur,
        dx: Math.round((cur.dx || 0) + (sheetCx - rect.cx)),
      };
    }
    onCommitOverrides(next);
  };

  const alignSelectedSameLine = (pageIdx: number) => {
    const sheet = sheetRefs.current[pageIdx];
    if (!sheet || !onCommitOverrides || selectedIds.length < 2) return;
    const rects = selectedIds
      .map((id) => {
        const el = elementRefs.current[id];
        return el && sheet.contains(el)
          ? { id, rect: measureRectInSheet(el, sheet, activeScaleValue) }
          : null;
      })
      .filter(Boolean) as Array<{ id: string; rect: ReturnType<typeof measureRectInSheet> }>;
    if (rects.length < 2) return;
    const targetCy = rects[0].rect.cy;
    const next: Record<string, ElementOverride> = { ...layoutOverrides };
    for (const item of rects) {
      const cur = next[item.id] || {};
      next[item.id] = {
        ...cur,
        dy: Math.round((cur.dy || 0) + (targetCy - item.rect.cy)),
      };
    }
    onCommitOverrides(next);
  };

  const distributeSelectedEqualGap = (pageIdx: number) => {
    const sheet = sheetRefs.current[pageIdx];
    if (!sheet || !onCommitOverrides || selectedIds.length < 3) return;
    const items = selectedIds
      .map((id) => {
        const el = elementRefs.current[id];
        return el && sheet.contains(el)
          ? { id, rect: measureRectInSheet(el, sheet, activeScaleValue) }
          : null;
      })
      .filter(Boolean) as Array<{ id: string; rect: ReturnType<typeof measureRectInSheet> }>;
    if (items.length < 3) return;
    items.sort((a, b) => a.rect.top - b.rect.top);

    const firstTop = items[0].rect.top;
    const lastBottom = items[items.length - 1].rect.bottom;
    const totalHeights = items.reduce((s, x) => s + x.rect.height, 0);
    const equalGap = (lastBottom - firstTop - totalHeights) / (items.length - 1);

    const next: Record<string, ElementOverride> = { ...layoutOverrides };
    let cursorY = firstTop;
    for (const item of items) {
      const cur = next[item.id] || {};
      const deltaY = cursorY - item.rect.top;
      next[item.id] = {
        ...cur,
        dy: Math.round((cur.dy || 0) + deltaY),
      };
      cursorY += item.rect.height + equalGap;
    }
    onCommitOverrides(next);
  };

  const fontFamilyCss =
    template.styling.fontFamily === 'serif'
      ? "'Georgia', 'Times New Roman', serif"
      : template.styling.fontFamily === 'hindi'
      ? "'Noto Sans Devanagari', 'Nirmala UI', 'Mangal', system-ui, sans-serif"
      : "var(--font-geist-sans), system-ui, -apple-system, 'Segoe UI', sans-serif";

  const baseFontSizePx =
    template.styling.fontSize === 'sm' ? 12.5 : template.styling.fontSize === 'lg' ? 15.5 : 13.5;

  const blocks: FlowBlock[] = useMemo(() => {
    const list: FlowBlock[] = [];
    for (const sec of sections) {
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
    const ov = effectiveOverrides[id];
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

  const getCurrentAnswerLines = (q: QuestionItem) => {
    if (q.answerLines !== undefined) return q.answerLines;
    return template.styling.answerSpaceEnabled ? template.styling.answerSpaceLines ?? 3 : 0;
  };

  const wrapEditable = (
    elementId: string,
    pageIdx: number,
    children: React.ReactNode,
    questionMeta?: { sectionId: string; q: QuestionItem },
    extraClass = ''
  ) => {
    const isSelected = interactive && selectedIds.includes(elementId);
    const isPrimary = interactive && selectedIds[0] === elementId;
    const ov = effectiveOverrides[elementId];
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
        ref={(el) => {
          elementRefs.current[elementId] = el;
        }}
        onPointerDown={(e) => beginDrag(e, elementId, pageIdx, 'move')}
        onClick={(e) => {
          e.stopPropagation();
        }}
        style={{
          ...style,
          position: 'relative',
          zIndex: isSelected ? 40 : undefined,
          touchAction: 'none',
        }}
        className={`${extraClass} group cursor-move select-none transition-shadow ${
          isSelected
            ? 'outline outline-2 outline-[#1b365d] outline-offset-2 bg-[#1b365d]/[0.03]'
            : 'hover:outline hover:outline-1 hover:outline-dashed hover:outline-[#1b365d]/60 hover:outline-offset-1'
        }`}
      >
        {children}

        {/* Right-edge resize handle (resizes ALL selected!) */}
        {isSelected && (
          <div
            onPointerDown={(e) => beginDrag(e, elementId, pageIdx, 'resize')}
            title="Drag to resize width (resizes all selected)"
            style={{ touchAction: 'none' }}
            className="print:hidden absolute top-1/2 -right-3 -translate-y-1/2 w-3.5 h-10 rounded-full bg-[#1b365d] border-2 border-white shadow cursor-ew-resize"
          />
        )}

        {/* Primary selection floating micro-inspector */}
        {isPrimary && onCommitOverrides && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className="print:hidden absolute -top-10 left-0 flex items-center gap-0.5 px-1.5 py-1 rounded-md bg-[#1c1917] text-white text-[10px] shadow-xl whitespace-nowrap z-50"
          >
            {selectedIds.length > 1 && (
              <span className="px-1.5 py-0.5 mr-0.5 rounded bg-[#b44c2a] font-bold">
                {selectedIds.length} sel
              </span>
            )}
            <button
              type="button"
              onClick={() =>
                applyToSelected((cur) => ({
                  ...cur,
                  fontSizeScale: Math.max(0.7, Math.round(((cur.fontSizeScale || 1) - 0.1) * 10) / 10),
                }))
              }
              className="px-1.5 py-0.5 rounded hover:bg-white/15 font-semibold"
              title="Decrease font size"
            >
              A−
            </button>
            <button
              type="button"
              onClick={() =>
                applyToSelected((cur) => ({
                  ...cur,
                  fontSizeScale: Math.min(1.6, Math.round(((cur.fontSizeScale || 1) + 0.1) * 10) / 10),
                }))
              }
              className="px-1.5 py-0.5 rounded hover:bg-white/15 font-semibold"
              title="Increase font size"
            >
              A+
            </button>
            <span className="w-px h-3 bg-white/20 mx-0.5" />
            <button
              type="button"
              onClick={() => applyToSelected((cur) => ({ ...cur, textAlign: 'left' }))}
              className={`p-0.5 rounded hover:bg-white/15 ${ov?.textAlign === 'left' ? 'bg-white/20' : ''}`}
              title="Align left"
            >
              <AlignLeft className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => applyToSelected((cur) => ({ ...cur, textAlign: 'center' }))}
              className={`p-0.5 rounded hover:bg-white/15 ${ov?.textAlign === 'center' ? 'bg-white/20' : ''}`}
              title="Align center"
            >
              <AlignCenter className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => applyToSelected((cur) => ({ ...cur, textAlign: 'right' }))}
              className={`p-0.5 rounded hover:bg-white/15 ${ov?.textAlign === 'right' ? 'bg-white/20' : ''}`}
              title="Align right"
            >
              <AlignRight className="w-3 h-3" />
            </button>
            <span className="w-px h-3 bg-white/20 mx-0.5" />
            <button
              type="button"
              onClick={() => centerSelectedHorizontally(pageIdx)}
              className="p-0.5 rounded hover:bg-white/15"
              title="Center horizontally on page"
            >
              <AlignHorizontalJustifyCenter className="w-3 h-3" />
            </button>
            {selectedIds.length >= 2 && (
              <button
                type="button"
                onClick={() => alignSelectedSameLine(pageIdx)}
                className="p-0.5 rounded hover:bg-white/15"
                title="Align selected onto the same horizontal line"
              >
                <AlignVerticalJustifyCenter className="w-3 h-3" />
              </button>
            )}
            {selectedIds.length >= 3 && (
              <button
                type="button"
                onClick={() => distributeSelectedEqualGap(pageIdx)}
                className="p-0.5 rounded hover:bg-white/15"
                title="Distribute equal vertical spacing between selected"
              >
                <Rows3 className="w-3 h-3" />
              </button>
            )}
            {questionMeta && onUpdateQuestionAnswerLines && selectedIds.length === 1 && (
              <>
                <span className="w-px h-3 bg-white/20 mx-0.5" />
                <button
                  type="button"
                  onClick={() =>
                    onUpdateQuestionAnswerLines(
                      questionMeta.sectionId,
                      questionMeta.q.id,
                      Math.max(0, getCurrentAnswerLines(questionMeta.q) - 1)
                    )
                  }
                  className="px-1 py-0.5 rounded hover:bg-white/15"
                  title="Fewer answer lines for this question"
                >
                  L−
                </button>
                <span className="text-[9px] text-white/75 tabular-nums">
                  {getCurrentAnswerLines(questionMeta.q)}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateQuestionAnswerLines(
                      questionMeta.sectionId,
                      questionMeta.q.id,
                      Math.min(14, getCurrentAnswerLines(questionMeta.q) + 1)
                    )
                  }
                  className="px-1 py-0.5 rounded hover:bg-white/15"
                  title="More answer lines for this question"
                >
                  L+
                </button>
              </>
            )}
            <span className="w-px h-3 bg-white/20 mx-0.5" />
            <button
              type="button"
              onClick={() => applyToSelected(() => null)}
              className="p-0.5 rounded hover:bg-red-500/80"
              title="Reset selected"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderAnswerSpace = (q: QuestionItem) => {
    const lines = getCurrentAnswerLines(q);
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
            className={`font-bold uppercase tracking-wide text-neutral-950 leading-tight outline-none ${
              editingTextKey === 'institution-name' ? 'ring-1 ring-[#1b365d] bg-[#eef2f6]/50 px-1 cursor-text select-text' : ''
            }`}
            style={{ fontSize: '21px' }}
            contentEditable={editingTextKey === 'institution-name'}
            suppressContentEditableWarning
            onDoubleClick={(e) => {
              if (!interactive || !onInlineTextEdit) return;
              e.stopPropagation();
              setEditingTextKey('institution-name');
            }}
            onBlur={(e) => {
              if (editingTextKey === 'institution-name') {
                setEditingTextKey(null);
                onInlineTextEdit?.({
                  type: 'institution-name',
                  value: e.currentTarget.textContent || '',
                });
              }
            }}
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
              className={`font-bold uppercase tracking-wider text-neutral-950 outline-none ${
                editingTextKey === 'exam-title' ? 'ring-1 ring-[#1b365d] bg-[#eef2f6]/50 px-1 cursor-text select-text' : ''
              }`}
              style={{ fontSize: '13.5px' }}
              contentEditable={editingTextKey === 'exam-title'}
              suppressContentEditableWarning
              onDoubleClick={(e) => {
                if (!interactive || !onInlineTextEdit) return;
                e.stopPropagation();
                setEditingTextKey('exam-title');
              }}
              onBlur={(e) => {
                if (editingTextKey === 'exam-title') {
                  setEditingTextKey(null);
                  onInlineTextEdit?.({
                    type: 'exam-title',
                    value: e.currentTarget.textContent || '',
                  });
                }
              }}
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
            className={`font-bold uppercase tracking-wider text-neutral-950 outline-none ${
              editingTextKey === `sec-${sec.id}` ? 'ring-1 ring-[#1b365d] bg-[#eef2f6]/50 px-1 cursor-text select-text' : ''
            }`}
            style={{ fontSize: `${baseFontSizePx}px` }}
            contentEditable={editingTextKey === `sec-${sec.id}`}
            suppressContentEditableWarning
            onDoubleClick={(e) => {
              if (!interactive || !onInlineTextEdit) return;
              e.stopPropagation();
              setEditingTextKey(`sec-${sec.id}`);
            }}
            onBlur={(e) => {
              if (editingTextKey === `sec-${sec.id}`) {
                setEditingTextKey(null);
                onInlineTextEdit?.({
                  type: 'section-title',
                  sectionId: sec.id,
                  value: e.currentTarget.textContent || '',
                });
              }
            }}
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
                className={`text-neutral-950 whitespace-pre-wrap outline-none ${
                  editingTextKey === `q-${q.id}` ? 'ring-1 ring-[#1b365d] bg-[#eef2f6]/50 px-1 cursor-text select-text inline-block' : ''
                }`}
                contentEditable={editingTextKey === `q-${q.id}`}
                suppressContentEditableWarning
                onDoubleClick={(e) => {
                  if (!interactive || !onInlineTextEdit) return;
                  e.stopPropagation();
                  setEditingTextKey(`q-${q.id}`);
                }}
                onBlur={(e) => {
                  if (editingTextKey === `q-${q.id}`) {
                    setEditingTextKey(null);
                    onInlineTextEdit?.({
                      type: 'question-text',
                      sectionId: block.sectionId,
                      questionId: q.id,
                      value: e.currentTarget.textContent || '',
                    });
                  }
                }}
              >
                {editingTextKey === `q-${q.id}` ? q.text : <MathRenderer text={q.text} />}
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
      className="flex flex-col items-center gap-6 w-full min-w-0 mx-auto print-reset"
      onClick={(e) => {
        if (!interactive) return;
        if (suppressClearClickRef.current) return;
        // Only clear selection when user genuinely clicked empty background
        if (e.target === e.currentTarget || (e.target as HTMLElement).classList?.contains('a4-sheet')) {
          setSelectedIds([]);
          setEditingTextKey(null);
        }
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
        const showGuidesHere = interactive && activePageGuides?.pageIdx === pageIdx;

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
              ref={(el) => {
                sheetRefs.current[pageIdx] = el;
              }}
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
              {/* Subtle permanent center crosshair when dragging in Edit mode */}
              {interactive && activePageGuides?.pageIdx === pageIdx && (
                <div className="print:hidden pointer-events-none absolute inset-0 z-50">
                  {activePageGuides.lines.map((line, i) =>
                    line.kind === 'v' ? (
                      <div
                        key={`vl-${i}`}
                        style={{ left: `${line.pos}px` }}
                        className="absolute top-0 bottom-0 w-px border-l border-dashed border-[#e11d48]"
                      >
                        {line.label && (
                          <span className="absolute top-2 left-1 px-1 py-0.5 rounded bg-[#e11d48] text-white text-[9px] font-bold">
                            {line.label}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div
                        key={`hl-${i}`}
                        style={{ top: `${line.pos}px` }}
                        className="absolute left-0 right-0 h-px border-t border-dashed border-[#e11d48]"
                      >
                        {line.label && (
                          <span className="absolute left-2 -top-4 px-1 py-0.5 rounded bg-[#e11d48] text-white text-[9px] font-bold">
                            {line.label}
                          </span>
                        )}
                      </div>
                    )
                  )}

                  {/* Equal-spacing gap measurement bars */}
                  {activePageGuides.gaps.map((g, gi) => (
                    <div
                      key={`gap-${gi}`}
                      style={{
                        left: `${g.x}px`,
                        top: `${g.y1}px`,
                        height: `${Math.max(2, g.y2 - g.y1)}px`,
                      }}
                      className="absolute w-px bg-[#b44c2a]"
                    >
                      <div className="w-3 h-px bg-[#b44c2a] -ml-[5.5px]" />
                      <div className="w-3 h-px bg-[#b44c2a] -ml-[5.5px] absolute bottom-0" />
                      <span className="absolute top-1/2 left-2 -translate-y-1/2 px-1 py-0.5 rounded bg-[#b44c2a] text-white text-[9px] font-bold tabular-nums">
                        {g.gapPx}px
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Per-page watermark */}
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

              {/* Unused guide flag silence lint */}
              {showGuidesHere && null}

              {/* Page body */}
              <div className="relative z-10 h-full flex flex-col">
                {isFirst ? (
                  wrapEditable('header', pageIdx, renderHeader())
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
                      {wrapEditable(
                        block.elementId,
                        pageIdx,
                        renderBlockContent(block),
                        block.kind === 'question'
                          ? { sectionId: block.sectionId, q: block.question }
                          : undefined
                      )}
                    </React.Fragment>
                  ))}

                  {isLast &&
                    wrapEditable(
                      'end-marker',
                      pageIdx,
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
