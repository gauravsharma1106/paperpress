import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import {
  PageSize,
  SheetOrientation,
  TwoUpArrangement,
  TwoUpContentMode,
} from '@/types/exam';

const PAGE_MM: Record<PageSize, { w: number; h: number }> = {
  A4: { w: 210, h: 297 },
  Letter: { w: 215.9, h: 279.4 },
  Legal: { w: 215.9, h: 355.6 },
};

const PAGE_PX: Record<PageSize, { w: number; h: number }> = {
  A4: { w: 794, h: 1123 },
  Letter: { w: 816, h: 1056 },
  Legal: { w: 816, h: 1344 },
};

export interface PdfExportOptions {
  pageSize?: PageSize;
  halfSheetMode?: boolean;
  sheetOrientation?: SheetOrientation;
  twoUpArrangement?: TwoUpArrangement;
  twoUpContentMode?: TwoUpContentMode;
}

/** Places an image preserving its exact aspect ratio centered inside a target slot */
function addImageContain(
  pdf: jsPDF,
  imgData: string,
  srcW: number,
  srcH: number,
  slotX: number,
  slotY: number,
  slotW: number,
  slotH: number
) {
  const srcRatio = srcW / srcH;
  const slotRatio = slotW / slotH;
  let drawW = slotW;
  let drawH = slotH;
  if (srcRatio > slotRatio) {
    drawH = slotW / srcRatio;
  } else {
    drawW = slotH * srcRatio;
  }
  const x = slotX + (slotW - drawW) / 2;
  const y = slotY + (slotH - drawH) / 2;
  pdf.addImage(imgData, 'JPEG', x, y, drawW, drawH, undefined, 'FAST');
}

/**
 * Captures every discrete `.a4-sheet` element inside `containerId` onto clean PDF pages.
 * Full support for:
 * - Page sizes: A4 / Letter / Legal
 * - Orientation: Vertical (portrait) or Horizontal (landscape)
 * - 2-per-page sheet imposition: Side-by-Side OR Top-and-Bottom
 * - Content mode: Duplicate copies (for cutting half-sheets) OR Consecutive pages (P1+P2)
 */
export async function downloadExamAsPdf(
  title: string,
  containerId: string = 'printable-exam-paper',
  options?: PdfExportOptions
): Promise<void> {
  const container = document.getElementById(containerId);
  if (!container) {
    throw new Error('Printable container not found');
  }

  const sheets = Array.from(container.querySelectorAll('.a4-sheet')) as HTMLElement[];
  if (sheets.length === 0) {
    throw new Error('No sheets found to export');
  }

  const sizeKey: PageSize = options?.pageSize || 'A4';
  const twoUp = Boolean(options?.halfSheetMode);
  const arrangement: TwoUpArrangement = options?.twoUpArrangement || 'side-by-side';
  const contentMode: TwoUpContentMode = options?.twoUpContentMode || 'duplicate';
  const orientation: SheetOrientation =
    options?.sheetOrientation ||
    (twoUp && arrangement === 'side-by-side' ? 'landscape' : 'portrait');

  const baseMm = PAGE_MM[sizeKey];
  const px = PAGE_PX[sizeKey];
  const outW = orientation === 'landscape' ? baseMm.h : baseMm.w;
  const outH = orientation === 'landscape' ? baseMm.w : baseMm.h;

  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: sizeKey.toLowerCase() as 'a4' | 'letter' | 'legal',
    compress: true,
  });

  const capturedImages: string[] = [];

  for (let i = 0; i < sheets.length; i++) {
    const sheet = sheets[i];
    const clone = sheet.cloneNode(true) as HTMLElement;
    clone.style.position = 'fixed';
    clone.style.top = '0';
    clone.style.left = '-9999px';
    clone.style.width = `${px.w}px`;
    clone.style.height = `${px.h}px`;
    clone.style.transform = 'none';
    clone.style.border = 'none';
    clone.style.boxShadow = 'none';
    clone.style.margin = '0';
    clone.style.zIndex = '-1';
    document.body.appendChild(clone);

    try {
      const canvas = await html2canvas(clone, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        width: px.w,
        height: px.h,
        windowWidth: 1200,
      });
      capturedImages.push(canvas.toDataURL('image/jpeg', 0.96));
    } finally {
      document.body.removeChild(clone);
    }
  }

  if (twoUp) {
    // Build pairs of pages according to duplicate vs consecutive mode
    const pairs: Array<[string, string | null]> = [];
    if (contentMode === 'consecutive') {
      for (let i = 0; i < capturedImages.length; i += 2) {
        pairs.push([capturedImages[i], capturedImages[i + 1] || null]);
      }
    } else {
      for (const img of capturedImages) {
        pairs.push([img, img]);
      }
    }

    const pad = 4;
    const gap = 4;

    pairs.forEach(([firstImg, secondImg], pIdx) => {
      if (pIdx > 0) pdf.addPage();

      if (arrangement === 'side-by-side') {
        const slotW = (outW - pad * 2 - gap) / 2;
        const slotH = outH - pad * 2;
        addImageContain(pdf, firstImg, px.w, px.h, pad, pad, slotW, slotH);

        // Dashed vertical center cut line
        pdf.setDrawColor(150, 150, 150);
        pdf.setLineDashPattern([2, 2], 0);
        pdf.line(outW / 2, pad, outW / 2, outH - pad);
        pdf.setLineDashPattern([], 0);

        if (secondImg) {
          addImageContain(pdf, secondImg, px.w, px.h, pad + slotW + gap, pad, slotW, slotH);
        }
      } else {
        // top-bottom
        const slotW = outW - pad * 2;
        const slotH = (outH - pad * 2 - gap) / 2;
        addImageContain(pdf, firstImg, px.w, px.h, pad, pad, slotW, slotH);

        // Dashed horizontal center cut line
        pdf.setDrawColor(150, 150, 150);
        pdf.setLineDashPattern([2, 2], 0);
        pdf.line(pad, outH / 2, outW - pad, outH / 2);
        pdf.setLineDashPattern([], 0);

        if (secondImg) {
          addImageContain(pdf, secondImg, px.w, px.h, pad, pad + slotH + gap, slotW, slotH);
        }
      }
    });
  } else {
    capturedImages.forEach((imgData, idx) => {
      if (idx > 0) pdf.addPage();
      addImageContain(pdf, imgData, px.w, px.h, 0, 0, outW, outH);
    });
  }

  const safeFileName = `${(title || 'Exam_Paper').replace(/[^a-zA-Z0-9_\-]/g, '_')}.pdf`;
  pdf.save(safeFileName);
}

/** Captures page thumbnails quickly for Step 4 live 2-up preview */
export async function captureSheetThumbnails(
  containerId: string,
  pageSize: PageSize = 'A4'
): Promise<string[]> {
  const container = document.getElementById(containerId);
  if (!container) return [];
  const sheets = Array.from(container.querySelectorAll('.a4-sheet')) as HTMLElement[];
  const px = PAGE_PX[pageSize];
  const out: string[] = [];

  for (const sheet of sheets) {
    const clone = sheet.cloneNode(true) as HTMLElement;
    clone.style.position = 'fixed';
    clone.style.top = '0';
    clone.style.left = '-9999px';
    clone.style.width = `${px.w}px`;
    clone.style.height = `${px.h}px`;
    clone.style.transform = 'none';
    clone.style.border = 'none';
    clone.style.boxShadow = 'none';
    clone.style.margin = '0';
    clone.style.zIndex = '-1';
    document.body.appendChild(clone);
    try {
      const canvas = await html2canvas(clone, {
        scale: 1,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        width: px.w,
        height: px.h,
        windowWidth: 1200,
      });
      out.push(canvas.toDataURL('image/jpeg', 0.85));
    } finally {
      document.body.removeChild(clone);
    }
  }
  return out;
}
