import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { PageSize } from '@/types/exam';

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

/**
 * Exports every discrete `.a4-sheet` element inside the given container onto its
 * own exact PDF page (A4 / Letter / Legal) — OR 2-per-page half-sheet landscape!
 */
export async function downloadExamAsPdf(
  title: string,
  containerId: string = 'printable-exam-paper',
  options?: { pageSize?: PageSize; halfSheetMode?: boolean }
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
  const halfSheet = Boolean(options?.halfSheetMode);
  const mm = PAGE_MM[sizeKey];
  const px = PAGE_PX[sizeKey];

  const pdf = new jsPDF({
    orientation: halfSheet ? 'landscape' : 'portrait',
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

  if (halfSheet) {
    // 2 compact copies side-by-side per landscape sheet with a dashed cut line
    const landW = mm.h;
    const landH = mm.w;
    const slotW = landW / 2 - 4;
    const slotH = landH - 6;

    capturedImages.forEach((imgData, idx) => {
      if (idx > 0) pdf.addPage();
      // Left copy
      pdf.addImage(imgData, 'JPEG', 2, 3, slotW, slotH, undefined, 'FAST');
      // Dashed center cut line
      pdf.setDrawColor(160, 160, 160);
      pdf.setLineDashPattern([2, 2], 0);
      pdf.line(landW / 2, 2, landW / 2, landH - 2);
      pdf.setLineDashPattern([], 0);
      // Right copy (identical duplicate for easy 2-up printing/cutting)
      pdf.addImage(imgData, 'JPEG', landW / 2 + 2, 3, slotW, slotH, undefined, 'FAST');
    });
  } else {
    capturedImages.forEach((imgData, idx) => {
      if (idx > 0) pdf.addPage();
      pdf.addImage(imgData, 'JPEG', 0, 0, mm.w, mm.h, undefined, 'FAST');
    });
  }

  const safeFileName = `${(title || 'Exam_Paper').replace(/[^a-zA-Z0-9_\-]/g, '_')}.pdf`;
  pdf.save(safeFileName);
}
