import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

/**
 * Exports every discrete `.a4-sheet` element inside the given container onto its
 * own exact A4 PDF page (210mm x 297mm) with zero slicing or missing content.
 */
export async function downloadExamAsPdf(
  title: string,
  containerId: string = 'printable-exam-paper'
): Promise<void> {
  const container = document.getElementById(containerId);
  if (!container) {
    throw new Error('Printable container not found');
  }

  const sheets = Array.from(container.querySelectorAll('.a4-sheet')) as HTMLElement[];
  if (sheets.length === 0) {
    throw new Error('No A4 sheets found to export');
  }

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = 210;
  const pageHeight = 297;

  for (let i = 0; i < sheets.length; i++) {
    const sheet = sheets[i];

    // Clone the sheet offscreen at true unscaled 794x1123 pixels so CSS scale() never shrinks quality
    const clone = sheet.cloneNode(true) as HTMLElement;
    clone.style.position = 'fixed';
    clone.style.top = '0';
    clone.style.left = '-9999px';
    clone.style.width = '794px';
    clone.style.height = '1123px';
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
        width: 794,
        height: 1123,
        windowWidth: 1200,
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.96);
      if (i > 0) pdf.addPage();
      pdf.addImage(imgData, 'JPEG', 0, 0, pageWidth, pageHeight, undefined, 'FAST');
    } finally {
      document.body.removeChild(clone);
    }
  }

  const safeFileName = `${(title || 'Exam_Paper').replace(/[^a-zA-Z0-9_\-]/g, '_')}.pdf`;
  pdf.save(safeFileName);
}
